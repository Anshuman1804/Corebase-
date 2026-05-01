import "./App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Layout from "./components/app/Layout";
import Overview from "./pages/Overview";
import Services from "./pages/Services";
import Metrics from "./pages/Metrics";
import Pipelines from "./pages/Pipelines";
import Deployments from "./pages/Deployments";
import LoadTest from "./pages/LoadTest";
import Chaos from "./pages/Chaos";
import FeatureFlags from "./pages/FeatureFlags";
import Security from "./pages/Security";
import Costs from "./pages/Costs";
import Logs from "./pages/Logs";
import Alerts from "./pages/Alerts";
import Artifacts from "./pages/Artifacts";
import Assistant from "./pages/Assistant";
import { Toaster } from "sonner";

function App() {
    return (
        <div className="App">
            <BrowserRouter>
                <Routes>
                    <Route path="/" element={<Layout />}>
                        <Route index element={<Overview />} />
                        <Route path="services" element={<Services />} />
                        <Route path="metrics" element={<Metrics />} />
                        <Route path="pipelines" element={<Pipelines />} />
                        <Route path="deployments" element={<Deployments />} />
                        <Route path="load" element={<LoadTest />} />
                        <Route path="chaos" element={<Chaos />} />
                        <Route path="flags" element={<FeatureFlags />} />
                        <Route path="security" element={<Security />} />
                        <Route path="costs" element={<Costs />} />
                        <Route path="logs" element={<Logs />} />
                        <Route path="alerts" element={<Alerts />} />
                        <Route path="artifacts" element={<Artifacts />} />
                        <Route path="assistant" element={<Assistant />} />
                    </Route>
                </Routes>
            </BrowserRouter>
            <Toaster theme="dark" position="bottom-right" toastOptions={{
                style: { background: "#24283B", border: "1px solid #414868", color: "#C0CAF5", fontFamily: "JetBrains Mono" }
            }} />
        </div>
    );
}

export default App;
