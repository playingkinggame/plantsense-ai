import { Route, Routes } from "react-router-dom";
import AppLayout from "../layouts/AppLayout";
import About from "../pages/About";
import Alerts from "../pages/Alerts";
import Analytics from "../pages/Analytics";
import DatasetManager from "../pages/DatasetManager";
import IoTMonitoring from "../pages/IoTMonitoring";
import Landing from "../pages/Landing";
import ManualAnalysis from "../pages/ManualAnalysis";
import MLLab from "../pages/MLLab";
import Overview from "../pages/Overview";
import Settings from "../pages/Settings";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/app" element={<AppLayout />}>
        <Route index element={<Overview />} />
        <Route path="iot" element={<IoTMonitoring />} />
        <Route path="manual" element={<ManualAnalysis />} />
        <Route path="datasets" element={<DatasetManager />} />
        <Route path="ml" element={<MLLab />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="alerts" element={<Alerts />} />
        <Route path="settings" element={<Settings />} />
        <Route path="about" element={<About />} />
      </Route>
      <Route path="*" element={<Landing />} />
    </Routes>
  );
}
