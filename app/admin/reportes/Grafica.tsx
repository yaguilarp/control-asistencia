"use client";

import { useEffect, useRef } from "react";
import { Chart, registerables } from "chart.js";
Chart.register(...registerables);

export default function Grafica({ etiquetas, valores }: { etiquetas: string[]; valores: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = new Chart(ref.current, {
      type: "bar",
      data: {
        labels: etiquetas,
        datasets: [
          { label: "% asistencia", data: valores, backgroundColor: "rgba(37,99,235,.75)", borderRadius: 6, maxBarThickness: 46 },
          { label: "Umbral 80% (examen)", data: etiquetas.map(() => 80), type: "line" as const, borderColor: "#dc2626", borderWidth: 2, borderDash: [7, 5], pointRadius: 0 },
        ],
      },
      options: {
        responsive: true,
        scales: { y: { min: 0, max: 100, ticks: { callback: (v: string | number) => v + "%" } } },
        plugins: { legend: { labels: { boxWidth: 14 } } },
      },
    });
    return () => chart.destroy();
  }, [etiquetas, valores]);
  return <canvas ref={ref} height={230} />;
}
