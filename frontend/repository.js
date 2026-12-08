const page = document.body.dataset.reportPage;
const statusMessage = document.querySelector("#report-status");
const warningMessage = document.querySelector("#report-warning");
const rawInput = new URLSearchParams(window.location.search).get("repo");
const dependencyRows = [];
let repository;
let repositoryTree = [];

const reportFiles = {
  overview: "overview.html",
  codebase: "codebase.html",
  dependencies: "dependencies.html",
  activity: "activity.html",
};

function parseRepositoryUrl(value) {
  const input = value.trim();
  const normalized = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  let url;

  try {
    url = new URL(normalized);
  } catch {
    throw new Error("Enter a valid GitHub repository URL.");
  }

  if (!["github.com", "www.github.com"].includes(url.hostname.toLowerCase())) {
    throw new Error("Please use a URL from github.com.");
  }

  const [owner, repositoryName] = url.pathname.split("/").filter(Boolean);
  const name = repositoryName?.replace(/\.git$/i, "");
  if (!owner || !name || !/^[A-Za-z0-9-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(name)) {
    throw new Error("The URL must include a GitHub owner and repository name.");
  }

  return { owner, name, url: `https://github.com/${owner}/${name}` };
}

function updateReportNavigation(repoUrl) {
  for (const link of document.querySelectorAll("[data-report-link]")) {
    const destination = reportFiles[link.dataset.reportLink];
    if (destination) link.href = `/${destination}?repo=${encodeURIComponent(repoUrl)}`;
    link.classList.toggle("active", link.dataset.reportLink === page);
    if (link.dataset.reportLink === page) link.setAttribute("aria-current", "page");
  }
}

async function githubRequest(path) {
  let response;
  try {
    response = await fetch(`https://api.github.com${path}`, {
      headers: { Accept: "application/vnd.github+json" },
    });
  } catch {
    throw new Error("Could not connect to GitHub. Check your internet connection and try again.");
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 404) throw new Error("Repository or requested data was not found on GitHub.");
    if (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0") {
      throw new Error("GitHub’s public API rate limit has been reached. Please try again later.");
    }
    throw new Error(payload?.message || `GitHub returned an error (${response.status}).`);
  }
  return payload;
}

async function optionalRequest(request, warning) {
  try {
    return await request();
  } catch {
    warningList.push(warning);
    return null;
  }
}

let warningList = [];

function showWarnings() {
  warningMessage.textContent = warningList.join(" ");
  warningMessage.hidden = warningList.length === 0;
}

function element(tagName, text = "", className = "") {
  const node = document.createElement(tagName);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function clear(node) {
  node.replaceChildren();
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(value || 0);
}

function formatDate(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "Not available";
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

function relativeDate(value) {
  if (!value) return "Not available";
  const milliseconds = Date.now() - new Date(value).valueOf();
  if (!Number.isFinite(milliseconds)) return "Not available";
  const days = Math.max(0, Math.floor(milliseconds / 86_400_000));
  if (days < 1) return "within the past day";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} ${months === 1 ? "month" : "months"} ago`;
  const years = Math.floor(months / 12);
  return `${years} ${years === 1 ? "year" : "years"} ago`;
}

function basePath() {
  return `/repos/${encodeURIComponent(repository.owner.login)}/${encodeURIComponent(repository.name)}`;
}

function treePath() {
  return `${basePath()}/git/trees/${encodeURIComponent(repository.default_branch)}?recursive=1`;
}

function rawFileUrl(path) {
  const branch = encodeURIComponent(repository.default_branch);
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return `https://raw.githubusercontent.com/${encodeURIComponent(repository.owner.login)}/${encodeURIComponent(repository.name)}/${branch}/${encodedPath}`;
}

function stat(label, value) {
  const wrapper = element("div", "", "report-stat");
  wrapper.append(element("dt", label), element("dd", value));
  return wrapper;
}

function detail(label, value) {
  const wrapper = element("div", "", "detail-row");
  wrapper.append(element("dt", label), element("dd", value || "Not specified"));
  return wrapper;
}

function insight(title, description) {
  const item = element("li", "", "insight-item");
  item.append(element("strong", title), element("p", description));
  return item;
}

function addListMessage(list, text) {
  const item = element("li", text, "empty-list-message");
  list.append(item);
}

function showLanguages(container, languages) {
  clear(container);
  const sorted = Object.entries(languages || {}).sort((left, right) => right[1] - left[1]);
  const total = sorted.reduce((sum, [, bytes]) => sum + bytes, 0);

  if (!sorted.length || !total) {
    container.append(element("p", "Language data is not available for this repository.", "panel-note"));
    return;
  }

  for (const [name, bytes] of sorted) {
    const percentage = (bytes / total) * 100;
    const row = element("div", "", "report-language-row");
    const label = element("span", name, "language-name");
    const track = element("span", "", "language-track");
    const fill = element("span");
    fill.style.width = `${percentage}%`;
    track.append(fill);
    const amount = element("span", `${percentage.toFixed(1)}%`, "language-percent");
    row.append(label, track, amount);
    container.append(row);
  }
}

function decodeBase64(value) {
  if (!value) return "";
  const binary = atob(value.replace(/\s/g, ""));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function loadRepository() {
  if (!rawInput) throw new Error("No repository URL was provided. Return to the home page and enter a public GitHub URL.");
  const parsed = parseRepositoryUrl(rawInput);
  updateReportNavigation(parsed.url);
  statusMessage.textContent = `Loading public data for ${parsed.owner}/${parsed.name}…`;
  repository = await githubRequest(`/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.name)}`);
  document.title = `${repository.full_name} | ${page.charAt(0).toUpperCase()}${page.slice(1)} | CodeAtlas`;
  document.querySelector('meta[name="description"]').content =
    `Explore ${repository.full_name}: repository metadata, source files, dependencies, and activity on CodeAtlas.`;
}

async function loadOverview() {
  const [languages, tree, readme] = await Promise.all([
    optionalRequest(() => githubRequest(`${basePath()}/languages`), "Language breakdown is unavailable."),
    optionalRequest(() => githubRequest(treePath()), "The repository file tree is unavailable."),
    optionalRequest(() => githubRequest(`${basePath()}/readme`), "The repository README is unavailable."),
  ]);
  const title = document.querySelector("#repo-title");
  const description = document.querySelector("#repo-description");
  const stats = document.querySelector("#overview-stats");
  const details = document.querySelector("#overview-details");
  const insights = document.querySelector("#overview-insights");
  const topics = document.querySelector("#overview-topics");
  const readmePreview = document.querySelector("#overview-readme");
  const githubLink = document.querySelector("#repo-github-link");
  const readmeLink = document.querySelector("#readme-github-link");

  title.textContent = repository.full_name;
  description.textContent = repository.description || "This repository does not have a description.";
  githubLink.href = repository.html_url;
  githubLink.hidden = false;
  stats.append(
    stat("Stars", formatNumber(repository.stargazers_count)),
    stat("Forks", formatNumber(repository.forks_count)),
    stat("Watchers", formatNumber(repository.subscribers_count)),
    stat("Open issues", formatNumber(repository.open_issues_count)),
    stat("Repository size", repository.size < 1024 ? `${repository.size} KB` : `${(repository.size / 1024).toFixed(1)} MB`),
  );
  details.append(
    detail("Primary language", repository.language),
    detail("Default branch", repository.default_branch),
    detail("License", repository.license?.name),
    detail("Visibility", repository.visibility),
    detail("Created", formatDate(repository.created_at)),
    detail("Last updated", formatDate(repository.updated_at)),
  );

  const topLanguage = Object.entries(languages || {}).sort((left, right) => right[1] - left[1])[0]?.[0] || repository.language;
  if (topLanguage) insights.append(insight("Most-used language", `${topLanguage} has the largest share of the language data reported by GitHub.`));
  if (repository.pushed_at) {
    insights.append(insight("Latest push", `GitHub reports a push ${relativeDate(repository.pushed_at)}. Activity is one signal; review the commit history for more context.`));
  }
  insights.append(insight(
    repository.archived ? "Archived repository" : "Repository status",
    repository.archived ? "The owner has marked this repository as archived on GitHub." : "This repository is not marked as archived on GitHub.",
  ));
  if (tree?.tree) {
    const fileCount = tree.tree.filter((entry) => entry.type === "blob").length;
    const countText = tree.truncated ? `at least ${formatNumber(fileCount)}` : formatNumber(fileCount);
    insights.append(insight("Tracked files", `The default branch contains ${countText} file entries in the GitHub tree response.`));
  }
  insights.append(insight(
    "Community context",
    `${formatNumber(repository.stargazers_count)} stars and ${formatNumber(repository.forks_count)} forks are visibility signals, not measures of current maintenance or code quality.`,
  ));
  insights.append(insight(
    "A useful first stop",
    readme?.content
      ? "GitHub returned a README. Start there for the project’s own setup and usage details."
      : "No README content was returned. Check the root files and project manifests for setup clues.",
  ));
  if (repository.fork) insights.append(insight("Fork", "This repository is a fork of another GitHub project."));
  if (!insights.childElementCount) insights.append(insight("Repository data", "GitHub did not provide enough data to generate additional insights."));

  clear(topics);
  if (repository.topics?.length) {
    for (const topic of repository.topics) topics.append(element("span", topic, "topic-chip"));
  } else {
    topics.append(element("p", "No GitHub topics are listed for this repository.", "panel-note"));
  }
  showLanguages(document.querySelector("#overview-languages"), languages);

  if (readme?.content) {
    readmePreview.textContent = decodeBase64(readme.content).slice(0, 10000);
    readmeLink.href = readme.html_url || repository.html_url;
    readmeLink.hidden = false;
  } else {
    readmePreview.textContent = "A README preview is not available.";
  }
  if (tree?.truncated) warningList.push("GitHub truncated the file tree response, so file counts may be incomplete.");
}

async function loadCodebase() {
  const [languages, tree] = await Promise.all([
    optionalRequest(() => githubRequest(`${basePath()}/languages`), "Language breakdown is unavailable."),
    optionalRequest(() => githubRequest(treePath()), "The repository file tree is unavailable."),
  ]);
  repositoryTree = tree?.tree?.filter((entry) => entry.type === "blob") || [];
  repositoryTree.sort((left, right) => left.path.localeCompare(right.path));
  document.querySelector("#repo-label").textContent = repository.full_name;
  showLanguages(document.querySelector("#codebase-languages"), languages);
  const directories = new Set(repositoryTree.flatMap((entry) => entry.path.includes("/") ? [entry.path.split("/")[0]] : []));
  document.querySelector("#codebase-summary").append(
    detail("Files in tree", tree?.truncated ? `At least ${formatNumber(repositoryTree.length)}` : formatNumber(repositoryTree.length)),
    detail("Top-level folders", formatNumber(directories.size)),
    detail("Default branch", repository.default_branch),
    detail("Tree status", tree?.truncated ? "Truncated by GitHub" : "Complete response"),
  );
  renderCodebaseInsights(tree);
  if (tree?.truncated) {
    document.querySelector("#tree-note").textContent = "GitHub returned a truncated tree. Search covers only the file entries included in this response.";
  }
  document.querySelector("#file-search").addEventListener("input", renderFileList);
  document.querySelector("#codebase-files").addEventListener("click", handleFileSelection);
  renderFileList();
}

function renderCodebaseInsights(tree) {
  const insights = document.querySelector("#codebase-insights");
  clear(insights);
  if (!tree?.tree) {
    insights.append(insight("Repository map unavailable", "GitHub did not return the file tree needed to identify likely entry points, documentation, or test paths."));
    return;
  }

  const filePaths = tree.tree.filter((entry) => entry.type === "blob").map((entry) => entry.path);
  const rootFiles = filePaths.filter((path) => !path.includes("/"));
  const topFolders = [...new Set(filePaths.flatMap((path) => path.includes("/") ? [path.split("/")[0]] : []))].sort();
  const usefulRootFiles = rootFiles.filter((path) =>
    /^(readme(?:\..*)?|contributing(?:\..*)?|package\.json|pyproject\.toml|requirements\.txt|cargo\.toml|go\.mod|pom\.xml|makefile|dockerfile)$/i.test(path),
  ).slice(0, 6);
  const testPaths = filePaths.filter((path) =>
    /(^|\/)(__tests__|tests?|specs?)(\/|$)|\.(test|spec)\.[^/]+$/i.test(path),
  ).slice(0, 5);
  const documentationPaths = filePaths.filter((path) =>
    /(^|\/)(readme(?:\.[^/]*)?|contributing(?:\.[^/]*)?|docs)(\/|$)/i.test(path),
  ).slice(0, 5);
  const automationPaths = filePaths.filter((path) =>
    /(^|\/)\.github\/workflows\/|(^|\/)(makefile|dockerfile|justfile)$/i.test(path),
  ).slice(0, 5);

  insights.append(insight(
    "Where to start",
    usefulRootFiles.length
      ? `Useful root-level files: ${usefulRootFiles.join(", ")}. These can reveal documentation, setup, or build tooling.`
      : rootFiles.length
        ? `No common setup marker was identified; root files include ${rootFiles.slice(0, 5).join(", ")}.`
        : "No root-level files were listed in the returned tree.",
  ));
  insights.append(insight(
    "Project structure",
    topFolders.length
      ? `${formatNumber(topFolders.length)} top-level ${topFolders.length === 1 ? "folder appears" : "folders appear"} in the file paths: ${topFolders.slice(0, 6).join(", ")}${topFolders.length > 6 ? ", and more" : ""}.`
      : "The returned file paths do not show any top-level folders.",
  ));
  insights.append(insight(
    "Tests and specs",
    testPaths.length
      ? `Paths with test/spec naming include ${testPaths.join(", ")}. Names are clues, not confirmation that tests run or pass.`
      : "No obvious test/spec paths were found by name in the returned tree; tests may use another naming pattern.",
  ));
  insights.append(insight(
    "Docs and automation",
    [
      documentationPaths.length ? `Documentation clues: ${documentationPaths.join(", ")}.` : "No obvious README, contribution guide, or docs path was found.",
      automationPaths.length ? `Build/CI clues: ${automationPaths.join(", ")}.` : "No common build or GitHub Actions path was found.",
    ].join(" "),
  ));
  if (tree.truncated) {
    insights.append(insight("Tree coverage", "GitHub marked this file tree as truncated, so some paths may be missing from these observations."));
  }
}

function renderFileList() {
  const list = document.querySelector("#codebase-files");
  const query = document.querySelector("#file-search").value.trim().toLowerCase();
  const matching = repositoryTree.filter((entry) => entry.path.toLowerCase().includes(query));
  const visible = matching.slice(0, 250);
  clear(list);
  for (const entry of visible) {
    const item = element("li");
    const button = element("button", entry.path, "file-tree-button");
    button.type = "button";
    button.dataset.path = entry.path;
    button.dataset.size = String(entry.size || 0);
    item.append(button);
    list.append(item);
  }

  const count = document.querySelector("#file-count");
  count.textContent = `${formatNumber(matching.length)} matching files${matching.length > visible.length ? ` · showing the first ${visible.length}` : ""}`;
  if (!visible.length) addListMessage(list, "No files match this search.");
}

async function handleFileSelection(event) {
  const button = event.target.closest("button[data-path]");
  if (!button) return;
  const path = button.dataset.path;
  const previewMessage = document.querySelector("#file-preview-message");
  const previewContent = document.querySelector("#file-preview-content");
  const previewPath = document.querySelector("#file-preview-path");
  previewPath.textContent = path;
  previewContent.hidden = true;
  if (Number(button.dataset.size) > 250_000) {
    previewMessage.textContent = "This file is larger than the 250 KB preview limit. Open it on GitHub to inspect the full file.";
    return;
  }

  previewMessage.textContent = "Loading file contents…";
  try {
    const response = await fetch(rawFileUrl(path));
    if (!response.ok) throw new Error(`GitHub returned an error (${response.status}).`);
    previewContent.textContent = (await response.text()).slice(0, 250_000);
    previewContent.hidden = false;
    previewMessage.textContent = "";
  } catch (error) {
    previewMessage.textContent = error instanceof Error ? error.message : "The file could not be loaded.";
  }
}

const manifestKinds = new Map([
  ["package.json", "npm"],
  ["requirements.txt", "Python"],
  ["pyproject.toml", "Python"],
  ["Cargo.toml", "Rust"],
  ["go.mod", "Go"],
  ["composer.json", "PHP"],
  ["Gemfile", "Ruby"],
  ["pom.xml", "Java"],
  ["build.gradle", "Gradle"],
  ["build.gradle.kts", "Gradle"],
]);

function addDependency(dependencies, name, version, ecosystem, manifest, type = "Direct") {
  if (!name || name.startsWith("#")) return;
  dependencies.push({ name, version: version || "Unspecified", ecosystem, manifest, type });
}

function parseManifest(file, content, ecosystem) {
  const dependencies = [];
  const filename = file.split("/").at(-1);
  if (filename === "package.json" || filename === "composer.json") {
    try {
      const data = JSON.parse(content);
      const groups = filename === "package.json"
        ? [["dependencies", "Production"], ["devDependencies", "Development"], ["optionalDependencies", "Optional"], ["peerDependencies", "Peer"]]
        : [["require", "Production"], ["require-dev", "Development"]];
      for (const [field, type] of groups) {
        for (const [name, version] of Object.entries(data[field] || {})) addDependency(dependencies, name, version, ecosystem, file, type);
      }
    } catch {
      throw new Error(`Could not parse ${file}.`);
    }
    return dependencies;
  }

  if (filename === "requirements.txt") {
    for (const line of content.split(/\r?\n/)) {
      const value = line.trim();
      if (!value || value.startsWith("#") || value.startsWith("-")) continue;
      const match = value.match(/^([A-Za-z0-9_.-]+)(?:\[[^\]]+\])?\s*(?:(===|==|~=|>=|<=|!=|>|<)\s*([^\s;#]+))?/);
      if (match) addDependency(dependencies, match[1], match[3] ? `${match[2]} ${match[3]}` : "Unpinned", ecosystem, file);
    }
    return dependencies;
  }

  if (filename === "pyproject.toml") {
    const dependencyBlock = content.match(/(?:^|\n)\s*dependencies\s*=\s*\[([\s\S]*?)\]/m)?.[1] || "";
    for (const match of dependencyBlock.matchAll(/["']([A-Za-z0-9_.-]+)\s*(?:(===|==|~=|>=|<=|!=|>|<)\s*([^"';\s]+))?["']/g)) {
      addDependency(dependencies, match[1], match[3] ? `${match[2]} ${match[3]}` : "Unpinned", ecosystem, file);
    }
    for (const line of content.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z0-9_.-]+)\s*=\s*["']([^"']+)["']/);
      if (match && !["python", "name", "version", "description"].includes(match[1].toLowerCase())) {
        addDependency(dependencies, match[1], match[2], ecosystem, file, "Declared");
      }
    }
    return dependencies;
  }

  if (filename === "Cargo.toml") {
    let inDependencies = false;
    for (const line of content.split(/\r?\n/)) {
      const section = line.match(/^\s*\[+([^\]]+)\]+\s*$/)?.[1];
      if (section) {
        inDependencies = /(?:^|[.-])(?:dev-|build-)?dependencies(?:[.-]|$)/.test(section);
        continue;
      }
      if (!inDependencies) continue;
      const match = line.match(/^\s*([A-Za-z0-9_-]+)\s*=\s*(?:"([^"]+)"|\{[^}]*version\s*=\s*"([^"]+)")/);
      if (match) addDependency(dependencies, match[1], match[2] || match[3], ecosystem, file);
    }
    return dependencies;
  }

  if (filename === "go.mod") {
    let inBlock = false;
    for (const line of content.split(/\r?\n/)) {
      const value = line.trim();
      if (value.startsWith("require (")) { inBlock = true; continue; }
      if (inBlock && value === ")") { inBlock = false; continue; }
      const match = value.match(/^(?:require\s+)?([A-Za-z0-9./_-]+)\s+(v[^\s]+)(?:\s+(\/\/ indirect))?/);
      if (match) addDependency(dependencies, match[1], match[2], ecosystem, file, match[3] ? "Indirect" : "Direct");
    }
    return dependencies;
  }

  if (filename === "Gemfile") {
    for (const match of content.matchAll(/\bgem\s+["']([^"']+)["'](?:\s*,\s*["']([^"']+)["'])?/g)) {
      addDependency(dependencies, match[1], match[2] || "Unpinned", ecosystem, file);
    }
    return dependencies;
  }

  if (filename === "pom.xml") {
    for (const block of content.matchAll(/<dependency\b[^>]*>([\s\S]*?)<\/dependency>/g)) {
      const artifact = block[1].match(/<artifactId>\s*([^<]+)\s*<\/artifactId>/)?.[1];
      const version = block[1].match(/<version>\s*([^<]+)\s*<\/version>/)?.[1];
      if (artifact) addDependency(dependencies, artifact, version || "Managed", ecosystem, file);
    }
    return dependencies;
  }

  if (filename.startsWith("build.gradle")) {
    for (const match of content.matchAll(/\b(implementation|api|compileOnly|runtimeOnly|testImplementation)\s*(?:\(\s*)?["']([^:"']+):([^:"']+):([^"']+)["']/g)) {
      addDependency(dependencies, `${match[2]}:${match[3]}`, match[4], ecosystem, file, match[1]);
    }
  }
  return dependencies;
}

async function loadDependencies() {
  const tree = await optionalRequest(() => githubRequest(treePath()), "The repository file tree is unavailable.");
  const candidates = (tree?.tree || [])
    .filter((entry) => entry.type === "blob" && (entry.size || 0) <= 250_000 && manifestKinds.has(entry.path.split("/").at(-1)))
    .slice(0, 20);
  const manifests = await Promise.all(candidates.map(async (entry) => {
    const ecosystem = manifestKinds.get(entry.path.split("/").at(-1));
    try {
      const response = await fetch(rawFileUrl(entry.path));
      if (!response.ok) throw new Error(`GitHub returned an error (${response.status}).`);
      const content = await response.text();
      return { file: entry.path, ecosystem, dependencies: parseManifest(entry.path, content, ecosystem) };
    } catch {
      warningList.push(`Could not read the dependency manifest ${entry.path}.`);
      return { file: entry.path, ecosystem, dependencies: [] };
    }
  }));
  return { manifests, truncated: tree?.truncated || false };
}

function renderDependencies(data) {
  const manifestContainer = document.querySelector("#manifest-list");
  const insights = document.querySelector("#dependency-insights");
  const stats = document.querySelector("#dependency-stats");
  const ecosystems = new Set(data.manifests.map((manifest) => manifest.ecosystem));
  dependencyRows.splice(0, dependencyRows.length, ...data.manifests.flatMap((manifest) => manifest.dependencies));
  stats.append(
    stat("Declared packages", formatNumber(dependencyRows.length)),
    stat("Manifests found", formatNumber(data.manifests.length)),
    stat("Ecosystems", formatNumber(ecosystems.size)),
  );
  clear(manifestContainer);
  if (!data.manifests.length) {
    manifestContainer.append(element("p", "No supported dependency manifests were found in this repository.", "panel-note"));
  } else {
    for (const manifest of data.manifests) {
      const card = element("article", "", "manifest-card");
      card.append(
        element("strong", manifest.file),
        element("span", manifest.ecosystem),
        element("span", `${formatNumber(manifest.dependencies.length)} declared packages`),
      );
      manifestContainer.append(card);
    }
  }

  if (dependencyRows.length) {
    const countByEcosystem = new Map();
    for (const dependency of dependencyRows) countByEcosystem.set(dependency.ecosystem, (countByEcosystem.get(dependency.ecosystem) || 0) + 1);
    const largest = [...countByEcosystem.entries()].sort((left, right) => right[1] - left[1])[0];
    const manifestLabel = data.manifests.length === 1 ? "supported manifest file" : "supported manifest files";
    insights.append(insight("Declared package count", `Found ${formatNumber(dependencyRows.length)} package entries across ${data.manifests.length} ${manifestLabel}.`));
    if (largest) insights.append(insight("Largest ecosystem", `${largest[0]} has the most declared entries in the manifests that were read.`));
    const developmentCount = dependencyRows.filter((item) => /development|dev/i.test(item.type)).length;
    if (developmentCount) insights.append(insight("Development packages", `${formatNumber(developmentCount)} entries are marked for development use by their manifest.`));
  } else {
    insights.append(insight("No package entries detected", "No package declarations were recognized in the supported manifests that were found."));
  }
  if (data.truncated) warningList.push("GitHub truncated the file tree response. Some dependency manifests may not have been included.");
  renderDependencyRows();
}

function renderDependencyRows() {
  const tbody = document.querySelector("#dependency-rows");
  const query = document.querySelector("#dependency-search").value.trim().toLowerCase();
  const matches = dependencyRows.filter((item) => [item.name, item.version, item.ecosystem, item.manifest, item.type].join(" ").toLowerCase().includes(query));
  clear(tbody);
  for (const item of matches.slice(0, 500)) {
    const row = element("tr");
    for (const value of [item.name, item.version, item.ecosystem, item.manifest, item.type]) {
      row.append(element("td", value));
    }
    tbody.append(row);
  }
  document.querySelector("#dependency-count").textContent = `${formatNumber(matches.length)} matching entries${matches.length > 500 ? " · showing first 500" : ""}`;
  if (!matches.length) {
    const row = element("tr");
    const cell = element("td", "No dependencies match this search.");
    cell.colSpan = 5;
    row.append(cell);
    tbody.append(row);
  }
}

async function loadActivity() {
  const [commits, contributors, releases] = await Promise.all([
    optionalRequest(() => githubRequest(`${basePath()}/commits?per_page=8`), "Recent commits are unavailable."),
    optionalRequest(() => githubRequest(`${basePath()}/contributors?per_page=8`), "Contributor data is unavailable."),
    optionalRequest(() => githubRequest(`${basePath()}/releases?per_page=5`), "Release data is unavailable."),
  ]);
  document.querySelector("#repo-label").textContent = repository.full_name;
  document.querySelector("#activity-stats").append(
    stat("Stars", formatNumber(repository.stargazers_count)),
    stat("Forks", formatNumber(repository.forks_count)),
    stat("Watchers", formatNumber(repository.subscribers_count)),
    stat("Open issues", formatNumber(repository.open_issues_count)),
    stat("Created", formatDate(repository.created_at)),
  );

  const insights = document.querySelector("#activity-insights");
  insights.append(insight("Last reported push", repository.pushed_at ? `GitHub reports the latest push was ${relativeDate(repository.pushed_at)} (${formatDate(repository.pushed_at)}).` : "GitHub has no push date available for this repository."));
  insights.append(insight("Repository age", `Created on GitHub ${formatDate(repository.created_at)}.`));
  insights.append(insight("Archive status", repository.archived ? "The owner has archived this repository." : "This repository is not marked as archived."));
  if (Array.isArray(contributors)) insights.append(insight("Contributor sample", `GitHub returned ${formatNumber(contributors.length)} contributors on the first results page.`));
  renderCommits(commits);
  renderContributors(contributors);
  renderReleases(releases);
}

function renderCommits(commits) {
  const list = document.querySelector("#recent-commits");
  clear(list);
  if (!Array.isArray(commits) || !commits.length) {
    addListMessage(list, "No recent commits were returned.");
    return;
  }
  for (const commit of commits) {
    const item = element("li", "", "timeline-item");
    const link = element("a", commit.sha.slice(0, 7));
    link.href = commit.html_url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const message = element("p", commit.commit.message.split("\n")[0], "commit-message");
    const byline = element("span", `${commit.author?.login || commit.commit.author?.name || "Unknown author"} · ${relativeDate(commit.commit.author?.date)}`);
    item.append(link, message, byline);
    list.append(item);
  }
}

function renderContributors(contributors) {
  const list = document.querySelector("#contributors-list");
  clear(list);
  if (!Array.isArray(contributors) || !contributors.length) {
    addListMessage(list, "Contributor data is not available.");
    return;
  }
  for (const contributor of contributors) {
    const item = element("li", "", "person-item");
    const link = element("a", contributor.login);
    link.href = contributor.html_url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    item.append(link, element("span", `${formatNumber(contributor.contributions)} contributions`));
    list.append(item);
  }
}

function renderReleases(releases) {
  const list = document.querySelector("#releases-list");
  clear(list);
  if (!Array.isArray(releases) || !releases.length) {
    addListMessage(list, "No published releases were returned.");
    return;
  }
  for (const release of releases) {
    const item = element("li", "", "release-item");
    const link = element("a", release.name || release.tag_name);
    link.href = release.html_url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    item.append(link, element("span", release.tag_name), element("time", formatDate(release.published_at)));
    list.append(item);
  }
}

async function initializeReport() {
  if (!statusMessage) return;
  warningList = [];
  try {
    await loadRepository();
    if (page === "overview") await loadOverview();
    else if (page === "codebase") await loadCodebase();
    else if (page === "dependencies") {
      document.querySelector("#repo-label").textContent = repository.full_name;
      document.querySelector("#dependency-search").addEventListener("input", renderDependencyRows);
      renderDependencies(await loadDependencies());
    } else if (page === "activity") await loadActivity();
    statusMessage.textContent = "";
  } catch (error) {
    statusMessage.textContent = error instanceof Error ? error.message : "The repository report could not be loaded.";
    statusMessage.classList.add("error");
  } finally {
    showWarnings();
  }
}

void initializeReport();
