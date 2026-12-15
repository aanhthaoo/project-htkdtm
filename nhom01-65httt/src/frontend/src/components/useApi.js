import { useEffect, useState } from "react";
import { api } from "../api/client.js";

// Hook tải dữ liệu: { data, error, loading, reload }.
// Hỗ trợ path = null/"" để bỏ qua gọi API có điều kiện mà không vi phạm Rules of Hooks.
export default function useApi(path, options) {
  const [state, setState] = useState({ data: null, error: null, loading: Boolean(path) });
  const [tick, setTick] = useState(0);
  const key = JSON.stringify([path, options?.params]);

  useEffect(() => {
    if (!path) {
      setState({ data: null, error: null, loading: false });
      return undefined;
    }
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    api(path, options)
      .then((data) => !cancelled && setState({ data, error: null, loading: false }))
      .catch((error) => !cancelled && setState({ data: null, error, loading: false }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick]);

  return { ...state, reload: () => setTick((t) => t + 1) };
}
