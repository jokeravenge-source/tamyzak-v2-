import React from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import HomeTeslaCard from "./components/home/HomeTeslaCard";
createRoot(document.getElementById("root")!).render(<HomeTeslaCard language="ar" />);
