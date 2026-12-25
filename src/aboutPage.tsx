import '@fontsource-variable/karla/wght.css'
import '@fontsource/bowlby-one/latin-400.css'
import { render } from 'preact'
import { About } from './About'
import './style.css'
import './topStrip'

render(<About month={new Date().getMonth() + 1} />, document.getElementById('app')!)
