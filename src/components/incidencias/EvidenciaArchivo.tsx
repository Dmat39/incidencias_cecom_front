'use client';

import { File, FileText, ZoomIn } from 'lucide-react';
import { useArchivo } from '@/hooks/useArchivo';
import { formatDate } from '@/lib/date';

interface Evidencia { id: number; nombreArchivo?: string | null; rutaArchivo?: string | null; fechaHoraRegistro?: string | null }

/** Foto, video, audio o documento de una incidencia. Se descarga con la sesión: su enlace no sirve fuera del sistema. */
export default function EvidenciaArchivo({ ev, onAmpliar }: { ev: Evidencia; onAmpliar: (url: string) => void }) {
  const { url, error } = useArchivo(`/evidencias/${ev.id}/archivo`);
  const nombre = ev.nombreArchivo || ev.rutaArchivo?.replace(/\\/g, '/').split('/').pop() || 'archivo';
  const es = (ext: string) => new RegExp(`\\.(${ext})$`, 'i').test(nombre);
  const marco = 'flex aspect-square w-full items-center justify-center bg-gray-100 dark:bg-gray-700/50';

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800/50">
      {error ? <div className={`${marco} p-3 text-center text-xs text-red-600 dark:text-red-400`}>No se pudo abrir el archivo</div>
        : !url ? <div className={`${marco} animate-pulse`} />
        : es('jpg|jpeg|png|gif|webp|bmp') ? (
          <button className={`relative overflow-hidden ${marco}`} aria-label={`Ampliar ${nombre}`} onClick={() => onAmpliar(url)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={nombre} className="h-full w-full object-cover transition-transform group-hover:scale-105" />
            <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/20">
              <ZoomIn className="h-6 w-6 text-white opacity-0 drop-shadow transition-opacity group-hover:opacity-100" />
            </span>
          </button>
        ) : es('mp4|webm|ogg|avi|mov') ? <div className="aspect-square w-full bg-gray-900"><video src={url} className="h-full w-full object-contain" controls /></div>
        : es('m4a|mp3|aac|weba|3gp|wav') ? <div className={`${marco} p-2`}><audio src={url} className="w-full" controls /></div>
        : <div className={marco}>{es('pdf') ? <FileText className="h-10 w-10 text-red-400" /> : <File className="h-10 w-10 text-gray-400" />}</div>}
      <div className="flex flex-col gap-0.5 p-2">
        <p className="truncate text-xs font-medium text-gray-700 dark:text-gray-300" title={nombre}>{nombre}</p>
        {ev.fechaHoraRegistro && <p className="text-xs text-gray-400">{formatDate(ev.fechaHoraRegistro, 'dd/MM/yy HH:mm')}</p>}
        {url && <a href={url} download={nombre} className="mt-0.5 text-xs text-green-600 hover:underline">Descargar</a>}
      </div>
    </div>
  );
}
