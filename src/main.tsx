import { AccountApp } from './features/account'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './app/base.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing application root')

const Root = window.location.pathname === '/account' ? AccountApp : App
createRoot(root).render(<StrictMode><Root /></StrictMode>)
