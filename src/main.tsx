import { readLocalTeams } from './app/storage/migration'
import { AccountApp } from './features/account'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './app/base.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing application root')

const view = window.location.pathname === '/account' ? <AccountApp readLocalTeams={readLocalTeams}/> : <App/>
createRoot(root).render(<StrictMode>{view}</StrictMode>)
