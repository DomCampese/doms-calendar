import '@fontsource-variable/karla/wght.css'
import '@fontsource/bowlby-one/latin-400.css'
import './base.css'
import './controls.css'
import { render } from 'preact'
import { Analytics } from './Analytics'
import './autoUpdate'
import './topStrip'

render(<Analytics />, document.getElementById('app')!)
