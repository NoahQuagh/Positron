import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import '../../shared/style/project/paletteStyle.css';
import '../../shared/style/project/home/home.css';
import {LanguageProvider} from "./context/LanguageContext.jsx";


ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <LanguageProvider>
            <App />
        </LanguageProvider>
    </React.StrictMode>
);