import '@fontsource-variable/karla/wght.css'
import '@fontsource/bowlby-one/latin-400.css'
import './base.css'
import './controls.css'
import { render } from 'preact'
import { App } from './App'
import './autoUpdate'
import './topStrip'

render(<App />, document.getElementById('app')!)
