import React from "react";
import ReactDOM from "react-dom/client";
import "../popup/index.css";
import { OptionsApp } from "./OptionsApp";

const rootEl = document.getElementById("root");
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <OptionsApp />
    </React.StrictMode>
  );
}
