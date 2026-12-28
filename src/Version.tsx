import './Version.css'

/** The version in package.json. */
export const Version = () => <p class="version">Version {import.meta.env.VITE_VERSION}</p>
