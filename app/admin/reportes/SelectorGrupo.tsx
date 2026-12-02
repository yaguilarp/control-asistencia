"use client";

import { useRouter } from "next/navigation";

export default function SelectorGrupo({ grupos, valor }: { grupos: { id: number; nombre: string; codigo: string }[]; valor: number }) {
  const router = useRouter();
  return (
    <select style={{ maxWidth: 280 }} value={valor} onChange={e => router.push(`/admin/reportes?grupoId=${e.target.value}`)}>
      {grupos.map(g => <option key={g.id} value={g.id}>{g.nombre} ({g.codigo})</option>)}
    </select>
  );
}
