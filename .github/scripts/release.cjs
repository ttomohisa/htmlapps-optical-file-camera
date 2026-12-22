'use strict';
// Only the publish job on main receives contents:write. The downloaded bundle is data, never code.
const {readFileSync} = require('node:fs');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');

const stableFormat = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function stable(value) {
  if (typeof value !== 'string' || !stableFormat.test(value)) {
    throw new Error('Expected a stable MAJOR.MINOR.PATCH in app.config.json');
  }
  return value.split('.').map(BigInt);
}

function compareVersions(a, b) {
  const left = stable(a), right = stable(b);
  for (let i = 0; i < left.length; i++) {
    if (left[i] !== right[i]) return left[i] < right[i] ? -1 : 1;
  }
  return 0;
}

function hash(data) {
  return createHash('sha256').update(data).digest('hex');
}

function checksumText(files, hashes) {
  return files.slice(0, -1).map(file => hashes[file] + '  ' + file + '\n').join('');
}

function target({context, version = require('../../app.config.json').version}) {
  if (context.ref !== 'refs/heads/main' || context.eventName !== 'push' ||
      context.payload.forced === true || !/^[0-9a-f]{40}$/.test(context.sha)) throw new Error('Only an exact main commit can be released');
  stable(version);
  const tag = 'v' + version;
  const prefix = 'htmlapps-optical-file-camera-' + tag;
  return {version, tag, files:[prefix + '.html', prefix + '.self-extract.html', prefix + '.zip', 'SHA256SUMS.txt']};
}

// A network error or a rate/permission failure must never be treated as a missing tag/release.
async function lookup(request) {
  try { return (await request).data; }
  catch (error) { if (error.status === 404) return null; throw error; }
}

async function releaseByTag({github, context}, tag) {
  return lookup(github.rest.repos.getReleaseByTag({...context.repo, tag}));
}

async function hasTag({github, context}, tag) {
  const ref = 'tags/' + tag;
  const match = await lookup(github.rest.git.getRef({...context.repo, ref}));
  if (match === null) return false;
  if (match.ref !== 'refs/' + ref) throw new Error('Unexpected ref for ' + tag);
  let object = match.object;
  if (object.type === 'tag') {
    object = (await github.rest.git.getTag({...context.repo, tag_sha:object.sha})).data.object;
  }
  if (object.type !== 'commit' || object.sha !== context.sha) {
    throw new Error('Refusing to move ' + tag + ' from another commit');
  }
  return true;
}

function verifyRelease(release, {tag, files}, hashes) {
  if (!release || release.tag_name !== tag || release.draft || release.prerelease) {
    throw new Error('Expected a published stable release for ' + tag);
  }
  if (release.assets.length !== files.length) throw new Error('Unexpected assets for ' + tag);
  const published = {};
  for (const file of files) {
    const asset = release.assets.find(a => a.name === file);
    if (!asset || asset.state !== 'uploaded' || !(asset.size > 0)) throw new Error('Incomplete asset: ' + file);
    if (!/^sha256:[a-f0-9]{64}$/.test(asset.digest)) throw new Error('Missing upload digest: ' + file);
    published[file] = asset.digest.slice('sha256:'.length);
    if (hashes && published[file] !== hashes[file]) throw new Error('Upload digest mismatch: ' + file);
  }
  if (published[files.at(-1)] !== hash(checksumText(files, published))) {
    throw new Error('Published checksums do not match uploaded assets for ' + tag);
  }
}

async function configAt({github, context}, ref) {
  const {data} = await github.rest.repos.getContent({...context.repo, ref, path:'app.config.json'});
  if (data.encoding !== 'base64' || typeof data.content !== 'string') throw new Error('Expected app.config.json at ' + ref);
  return JSON.parse(Buffer.from(data.content, 'base64').toString('utf8')).version;
}

async function checkCurrentMain(args, candidate) {
  const {github, context} = args;
  const readMain = async () => {
    const {data} = await github.rest.git.getRef({...context.repo, ref:'heads/main'});
    if (data.ref !== 'refs/heads/main' || data.object.type !== 'commit' || !/^[0-9a-f]{40}$/.test(data.object.sha)) {
      throw new Error('Expected exact main branch ref');
    }
    return data.object.sha;
  };
  for (let attempt = 0; attempt < 3; attempt++) {
    const tip = await readMain();
    if (tip === context.sha) return; // The verified checkout is still the branch tip.
    // Compare immutable SHAs; using the moving branch name would race the config read.
    const {data} = await github.rest.repos.compareCommitsWithBasehead({
      ...context.repo, basehead: context.sha + '...' + tip, per_page: 1
    });
    if (data.status !== 'ahead' || data.merge_base_commit?.sha !== context.sha || data.behind_by !== 0) {
      throw new Error('Merged release commit is no longer an ancestor of main');
    }
    if (await configAt(args, tip) !== candidate.version) {
      throw new Error('The main version changed before this release could be published');
    }
    if (await readMain() === tip) return;
  }
  throw new Error('Main kept changing while checking release eligibility; rerun the original merge job');
}

async function prepare(args) {
  const {context} = args;
  const candidate = target(args);
  const before = context.payload.before;
  if (!/^[0-9a-f]{40}$/.test(before)) throw new Error('Missing previous main SHA');
  const previous = await configAt(args, before);
  const delta = compareVersions(candidate.version, previous);
  if (delta === 0) return '';
  if (delta < 0) throw new Error('Release version must increase');
  const tagged = await hasTag(args, candidate.tag);
  const existing = await releaseByTag(args, candidate.tag);
  if (existing === null) return candidate.tag;
  if (!tagged) throw new Error('Release exists without a matching tag');
  verifyRelease(existing, candidate);
  return '';
}

async function publish(args) {
  const {github, context, readFile = readFileSync, run = execFileSync} = args;
  const candidate = target(args);
  const {tag, files} = candidate;
  const paths = files.map(file => 'release-files/' + file);
  const hashes = Object.fromEntries(files.map((file, i) =>
    [file, hash(readFile(paths[i]))]));
  if (readFile(paths.at(-1)).toString('utf8') !== checksumText(files, hashes)) {
    throw new Error('SHA256SUMS.txt must match all three verified downloads');
  }

  const tagged = await hasTag(args, tag);
  const existing = await releaseByTag(args, tag);
  if (existing !== null) {
    if (!tagged) throw new Error('Release exists without a matching tag');
    verifyRelease(existing, candidate);
    return; // A rerun has a new build timestamp. Never replace published assets.
  }
  // The by-tag endpoint excludes drafts. An interrupted gh upload can leave one behind.
  const all = await github.paginate(github.rest.repos.listReleases, {...context.repo, per_page:100});
  if (all.some(r => r.tag_name === tag)) throw new Error('Review the existing release or draft for ' + tag);
  if (all.some(r => !r.draft && !r.prerelease && typeof r.tag_name === 'string' &&
      r.tag_name.startsWith('v') && stableFormat.test(r.tag_name.slice(1)) &&
      compareVersions(r.tag_name.slice(1), candidate.version) > 0)) {
    throw new Error('A newer stable version has already been published');
  }

  await checkCurrentMain(args, candidate);
  if (!tagged) await github.rest.git.createRef({...context.repo, ref:'refs/tags/' + tag, sha:context.sha});
  if (!await hasTag(args, tag)) throw new Error('Release tag not found: ' + tag);
  await checkCurrentMain(args, candidate);
  run('gh', ['release', 'create', tag, ...paths, '--repo', context.repo.owner + '/' + context.repo.repo,
    '--verify-tag', '--target', context.sha, '--title', 'Optical File ' + tag,
    '--generate-notes'], {stdio:'inherit'});
  if (!await hasTag(args, tag)) throw new Error('Published tag not found: ' + tag);
  verifyRelease(await releaseByTag(args, tag), candidate, hashes);
}

module.exports = {prepare, publish, releaseByTag};
