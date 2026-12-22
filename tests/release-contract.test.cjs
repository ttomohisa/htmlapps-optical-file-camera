// Run against the same entry points used by github-script. Fake GitHub, never tag a real repo.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8').replaceAll('\r\n', '\n');
const version = JSON.parse(read('app.config.json')).version;
const tag = 'v' + version;
const prefix = 'htmlapps-optical-file-camera-' + tag;
const files = [prefix + '.html', prefix + '.self-extract.html', prefix + '.zip', 'SHA256SUMS.txt'];
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const body = ['standalone', 'self-extract', 'bundle'];
body.push(body.map((data, i) => hash(data) + '  ' + files[i] + '\n').join(''));

test('release workflow isolates credentials and verifies the same-run bundle', () => {
  const yml = read('.github/workflows/release.yml');
  const [build, publish] = yml.split('\n  publish:\n');
  assert.ok(build.includes('branches: [main]') && build.includes('paths: [app.config.json]'));
  assert.doesNotMatch(yml, /^  (pull_request.*|workflow_dispatch):/m);
  assert.match(build, /contents: read/); assert.doesNotMatch(build, /contents: write/);
  assert.match(publish, /contents: write/);
  assert.ok(build.includes('./scripts/check-repository.ps1'));
  assert.ok(build.includes('.github/scripts/package-release.py'));
  assert.ok(publish.includes('artifact-ids: ${{ needs.build.outputs.artifact }}'));
  assert.ok(publish.includes('digest-mismatch: error'));
  assert.ok(!publish.includes('package-release.py'));
  assert.equal((yml.match(/ref: \$\{\{ github\.sha \}\}/g) || []).length, 2);
  assert.equal((yml.match(/persist-credentials: false/g) || []).length, 2);
  assert.ok(yml.match(/uses: [^\n]+/g).every(use => /@[a-f0-9]{40}( |$)/.test(use)));
  assert.ok(read('.github/workflows/build-standalone.yml').includes('node --test tests/release-contract.test.cjs'));
});

const sha = 'a'.repeat(40), before = 'b'.repeat(40), later = 'c'.repeat(40), laterAgain = 'd'.repeat(40);
const context = {repo: {owner: 'user', repo: 'project'}, sha, ref: 'refs/heads/main', eventName: 'push', payload: {before}};
const notFound = () => { throw Object.assign(new Error('missing'), {status: 404}); };
const existing = () => ({tag_name: tag, draft: false, prerelease: false,
  assets: files.map((name, i) => ({name, state: 'uploaded', size: body[i].length, digest: 'sha256:' + hash(body[i])}))});
function fixture(overrides = {}) {
  const state = {tagSha: null, release: null, previous: '0.0.0', main: sha, tipVersion: version, writes: [], ...overrides};
  const git = {
    async getRef({ref}) {
      if (ref === 'heads/main') {
        const tip = state.tips?.shift() || state.main;
        return {data: {ref:'refs/' + ref, object:{type:'commit', sha:tip}}};
      }
      assert.equal(ref, 'tags/' + tag);
      if (state.tagError) throw state.tagError;
      if (!state.tagSha) return notFound();
      return {data:{ref:'refs/' + ref, object:{type:state.annotated ? 'tag' : 'commit', sha:state.tagSha}}};
    },
    async getTag({tag_sha}) { assert.equal(tag_sha, state.tagSha); return {data:{object:{type:'commit', sha:state.annotated}}}; },
    async createRef({ref, sha:target}) {
      state.writes.push([ref, target]);
      state.tagSha = state.createRace ? before : target;
      if (state.advanceAfterTag) {
        state.main = later;
        state.tipVersion = state.advanceAfterTag;
      }
    }
  };
  const repos = {
    async getContent({ref, path}) {
      assert.ok([before, later, laterAgain].includes(ref)); assert.equal(path, 'app.config.json');
      const requestedVersion = ref === before ? state.previous : state.tipVersion;
      return {data:{encoding:'base64', content:Buffer.from(JSON.stringify({version:requestedVersion})).toString('base64')}};
    },
    async compareCommitsWithBasehead({basehead, per_page}) {
      assert.ok([before, later, laterAgain].some(tip => basehead === sha + '...' + tip));
      assert.equal(per_page, 1);
      const diverged = state.diverged || basehead.endsWith(before);
      return {data:{status:diverged ? 'diverged' : 'ahead', merge_base_commit:{sha:diverged ? before : sha},
        behind_by:diverged ? 1 : 0}};
    },
    async getReleaseByTag({tag:requested}) {
      assert.equal(requested, tag);
      if (state.releaseError) throw state.releaseError;
      return state.release ? {data:state.release} : notFound();
    },
    listReleases: 'list'
  };
  const github = {rest:{git, repos}, async paginate(fn) {
    assert.equal(fn, 'list'); if (state.listError) throw state.listError;
    return state.draft ? [{tag_name:tag, draft:true}] : state.otherReleases || [];
  }};
  const args = {github, context, version, readFile(name) {
    const i = files.indexOf(name.replace(/^release-files\//, ''));
    assert.ok(i >= 0, name);
    return Buffer.from(state.corrupt === i ? 'damaged' : body[i]);
  }, run(program, argv) {
    assert.equal(program, 'gh');
    state.writes.push(argv);
    state.release = existing();
    if (state.badUpload) state.release.assets[1].digest = 'sha256:' + '0'.repeat(64);
  }};
  return {state, args};
}

test('a main version bump creates one exact tag, attaches all assets, and is safe to rerun', async () => {
  const {prepare, publish} = require('../.github/scripts/release.cjs');
  const {state, args} = fixture();
  assert.equal(await prepare(args), tag);
  await publish(args);
  assert.deepEqual(state.writes[0], ['refs/tags/' + tag, sha]);
  const argv = state.writes[1];
  assert.deepEqual(argv.slice(0, 3), ['release', 'create', tag]);
  assert.ok(argv.includes('--verify-tag'));
  for (const file of files) assert.ok(argv.includes('release-files/' + file));
  assert.ok(argv.includes('--generate-notes'));
  assert.ok(!argv.includes('--latest'), 'Allow GitHub to update Latest automatically');
  assert.equal(await prepare(args), '');
  await publish(args);
  assert.equal(state.writes.length, 2);
});

test('unchanged versions skip, downgrade and invalid input fail; manual dispatch cannot publish', async () => {
  const {prepare, publish} = require('../.github/scripts/release.cjs');
  const {state, args} = fixture({previous:version});
  assert.equal(await prepare(args), '');
  await assert.rejects(prepare({...args, context:{...context, eventName:'workflow_dispatch', payload:{}}}));
  for (const v of ['01.2.3', '1.2.3; exit', '1.2.3\n', 'v1.2.3', null]) {
    await assert.rejects(prepare({...args, version:v}));
  }
  state.previous = '99.99.99';
  await assert.rejects(prepare(args));
  for (const ctx of [{...context, ref:'refs/heads/topic'}, {...context, eventName:'pull_request'},
    {...context, payload:{before, forced:true}}]) {
    await assert.rejects(prepare({...args, context:ctx}));
    await assert.rejects(publish({...args, context:ctx}));
  }
  assert.equal(state.writes.length, 0);
});

test('recover from an already-created lightweight or annotated tag only at this commit', async () => {
  const {publish} = require('../.github/scripts/release.cjs');
  for (const extra of [{tagSha:sha}, {tagSha:before, annotated:sha}]) {
    const {state, args} = fixture(extra);
    await publish(args);
    assert.equal(state.writes.length, 1);
    assert.deepEqual(state.writes[0].slice(0, 3), ['release', 'create', tag]);
  }
});

test('unexpected statuses, incomplete releases, drafts, conflicts and damaged files never reach tag or release writes', async () => {
  const {publish} = require('../.github/scripts/release.cjs');
  for (const options of [
    {main:before}, {tagSha:before}, {tagSha:sha, annotated:before}, {draft:true},
    {tagError:{status:403}}, {releaseError:{status:503}}, {listError:new Error('timeout')},
    {release:existing()}, {tagSha:before, release:existing()}, {tagSha:sha, release:{...existing(), assets:[]}},
    {corrupt:0}, {corrupt:1}, {corrupt:2}, {corrupt:3}
  ]) {
    const {state, args} = fixture(options);
    await assert.rejects(publish(args), undefined, JSON.stringify(options));
    assert.equal(state.writes.length, 0);
  }
});

test('reject tag changes before creating the release, and reject mismatched uploaded digests', async () => {
  const {publish} = require('../.github/scripts/release.cjs');
  for (const [options, count] of [[{createRace:true}, 1], [{badUpload:true}, 2]]) {
    const {state, args} = fixture(options);
    await assert.rejects(publish(args));
    assert.equal(state.writes.length, count);
  }
});

test('an intervening unrelated main merge does not change the tagged release commit', async () => {
  const {publish} = require('../.github/scripts/release.cjs');
  for (const options of [
    {main:later}, {advanceAfterTag:version}, {main:laterAgain, tips:[later, laterAgain]}
  ]) {
    const {state, args} = fixture(options);
    await publish(args);
    assert.deepEqual(state.writes[0], ['refs/tags/' + tag, sha]);
    const argv = state.writes[1];
    assert.equal(argv[argv.indexOf('--target') + 1], sha);
  }
});

test('superseded version, rewritten main or higher published release cannot be published', async () => {
  const {publish} = require('../.github/scripts/release.cjs');
  for (const options of [
    {main:later, tipVersion:'99.99.99'}, {main:later, diverged:true},
    {otherReleases:[{tag_name:'v99.99.99', draft:false, prerelease:false}]}
  ]) {
    const {state, args} = fixture(options);
    await assert.rejects(publish(args));
    assert.equal(state.writes.length, 0);
  }
  const {state, args} = fixture({advanceAfterTag:'99.99.99'});
  await assert.rejects(publish(args), /version changed/);
  assert.deepEqual(state.writes, [['refs/tags/' + tag, sha]]);
});

test('both prepare and publish fail closed for an existing release with inconsistent digests', async () => {
  const {prepare, publish} = require('../.github/scripts/release.cjs');
  for (const i of files.keys()) {
    const wrong = existing();
    wrong.assets[i].digest = 'sha256:' + '0'.repeat(64);
    const {state, args} = fixture({tagSha:sha, release:wrong});
    await assert.rejects(prepare(args), /Published checksums do not match uploaded assets/);
    await assert.rejects(publish(args), /Published checksums do not match uploaded assets/);
    assert.equal(state.writes.length, 0);
  }
});
