import { useState } from "react";
import Alert from "../components/Alert.jsx";
import Card from "../components/Card.jsx";
import PageHeader from "../components/PageHeader.jsx";
import SupersetEmbed from "../components/SupersetEmbed.jsx";
import useApi from "../components/useApi.js";

export default function Dashboard() {
  const { data, error } = useApi("/api/superset/dashboards");
  const [selected, setSelected] = useState("sector-rotation");

  return (
    <div className="space-y-4">
      <PageHeader title="Dashboard thị trường" />
      {error && <Alert kind="error">{error.message}</Alert>}
      {data && (
        <label className="flex flex-wrap items-center gap-3">
          Chọn dashboard
          <select
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
          >
            {data.map(({ key, title }) => <option key={key} value={key}>{title}</option>)}
          </select>
        </label>
      )}
      <Card>
        <SupersetEmbed key={selected} dashboardKey={selected} height={1500} />
      </Card>
    </div>
  );
}
