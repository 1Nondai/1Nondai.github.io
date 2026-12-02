import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import './custom.css'
import NotFound from './NotFound.js'

export default {
  extends: DefaultTheme,
  Layout () {
    return h(DefaultTheme.Layout, null, {
      'not-found': () => h(NotFound)
    })
  }
}
