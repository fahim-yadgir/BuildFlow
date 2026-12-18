import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { portal } from "./auth/portal";
import "./styles/theme.css";
import "./styles/global.css";
import "./styles/enhance.css";
import "./styles/buttons.css";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter basename={portal ? `/${portal}` : "/"}>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);