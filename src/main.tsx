import '@fontsource-variable/karla/wght.css'
import '@fontsource/bowlby-one/latin-400.css'
import { render } from 'preact'
import { App } from './App'
import './autoUpdate'
import './style.css'
import './topStrip'

render(<App />, document.getElementById('app')!)
