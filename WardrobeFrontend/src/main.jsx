/*
      Project: Wardrobe Management System
      File: main.jsx file
      Description: Initializes the React application 
        and renders the web application component into the root div in index.html.
*/
import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './App.css'

// Initialize and render the entire React application in index.html
createRoot(document.getElementById('root')).render(
    <App />
)
