function createGitHubIssue() {
    if (!projectData.name || !communicationPlan.stakeholderMatrix) {
        alert('Generate a communication plan before creating an issue.');
        return;
    }

    const repository = document.getElementById('issueRepo').value.trim();
    const repositoryParts = repository.split('/');
    const validRepository = repositoryParts.length === 2
        && repositoryParts.every(part => /^[A-Za-z0-9_.-]+$/.test(part) && part !== '.' && part !== '..');

    if (!validRepository) {
        alert('Enter a valid GitHub repository in owner/repo format.');
        return;
    }

    const title = `Stakeholder Communication Plan: ${projectData.name}`;
    const body = generateMarkdownReport();
    const issueUrl = new URL(
        `https://github.com/${encodeURIComponent(repositoryParts[0])}/${encodeURIComponent(repositoryParts[1])}/issues/new`
    );
    issueUrl.searchParams.set('title', title);
    issueUrl.searchParams.set('body', body);

    const issueLink = document.createElement('a');
    issueLink.href = issueUrl.toString();
    issueLink.target = '_blank';
    issueLink.rel = 'noopener noreferrer';
    issueLink.click();
}
