/** The number of the Deploy run that built the site. */
export const Version = () => <p class="version">Version {import.meta.env.VITE_VERSION ?? 'dev'}</p>
