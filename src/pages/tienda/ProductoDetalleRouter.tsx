import { useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Icon } from '@iconify/react';
import axios from 'axios';
import { obtenerTiendaPublica, tiendaPublicaEnCache } from '@/lib/tiendaPublica';
import ProductoDetalle from './ProductoDetalle';
import GadgetsProductoDetalle from './GadgetsProductoDetalle';
import AutopartesProductoDetalle from './AutopartesProductoDetalle';
import ModaProductoDetalle from './ModaProductoDetalle';
import TecnologiaProductoDetalle from './TecnologiaProductoDetalle';
import ConstruccionProductoDetalle from './ConstruccionProductoDetalle';
import FalconProductoDetalle from './FalconProductoDetalle';
import MayeProductoDetalle from './MayeProductoDetalle';
import ApiculturaProductoDetalle from './ApiculturaProductoDetalle';

import UrbanoProductoDetalle from './UrbanoProductoDetalle';
import { resolveTemplateId } from '@/components/tienda/resolveTemplate';
import CargandoTienda from '@/components/tienda/CargandoTienda';
import StoreWhatsAppButton from '@/components/tienda/StoreWhatsAppButton';
import { useStorePreviewNavigation } from '@/utils/useStorePreviewNavigation';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4001/api';

const DETAIL_PAGE_BY_TEMPLATE: Record<string, ComponentType> = {
  gadgets: GadgetsProductoDetalle,
  autopartes: AutopartesProductoDetalle,
  tecnologia: TecnologiaProductoDetalle,
  construccion: ConstruccionProductoDetalle,
  falcon: FalconProductoDetalle,
  maye: MayeProductoDetalle,
  moda: ModaProductoDetalle,
  urbano: UrbanoProductoDetalle,
  apicultura: ApiculturaProductoDetalle,
};

export default function ProductoDetalleRouter() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const previewPlantillaId = searchParams.get('previewPlantilla');
  useStorePreviewNavigation(previewPlantillaId);
  // Con la tienda ya en memoria (vino de otra página) la plantilla se sabe al instante.
  const [enCache] = useState(() => (previewPlantillaId ? null : tiendaPublicaEnCache(slug)));
  const [plantillaId, setPlantillaId] = useState<string | null>(enCache ? enCache.diseno?.plantillaId || '' : null);
  const [tienda, setTienda] = useState<any>(enCache);
  const [loading, setLoading] = useState(!enCache);
  // Si la tienda no llega no se sabe su plantilla: reintentar, nunca caer en la ficha por defecto.
  const [errorTienda, setErrorTienda] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (previewPlantillaId) {
      setPlantillaId(previewPlantillaId);
      setLoading(false);
      return;
    }
    if (!slug) return;
    obtenerTiendaPublica(slug)
      .then((res) => {
        const tienda = res.data.data || res.data;
        setPlantillaId(tienda?.diseno?.plantillaId || '');
        setTienda(tienda);
      })
      .catch((e) => {
        setPlantillaId('');
        setErrorTienda(!(axios.isAxiosError(e) && e.response?.status === 404));
      })
      .finally(() => setLoading(false));
  }, [slug, previewPlantillaId, intento]);

  if (loading || errorTienda) {
    return (
      <CargandoTienda
        error={!loading && errorTienda}
        onReintentar={() => { setErrorTienda(false); setLoading(true); setIntento((n) => n + 1); }}
      />
    );
  }

  const DetailPage = DETAIL_PAGE_BY_TEMPLATE[resolveTemplateId(plantillaId)] || ProductoDetalle;
  // El WhatsApp va aquí y no en cada ficha: así ninguna plantilla se queda sin él (YARTEC).
  return (
    <>
      <DetailPage />
      <StoreWhatsAppButton tienda={tienda} />
    </>
  );
}
