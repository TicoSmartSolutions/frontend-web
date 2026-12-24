import type { RouteObject } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { ConsultaPage } from './pages/ConsultaPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PagamentoPage } from './pages/PagamentoPage'
import { PedidoPage } from './pages/PedidoPage'
import { ROUTE_PATTERNS } from './routePaths'

/** Route table; each page lives in its own file so they evolve in parallel. */
export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { path: ROUTE_PATTERNS.home, element: <HomePage /> },
      { path: ROUTE_PATTERNS.consulta, element: <ConsultaPage /> },
      { path: ROUTE_PATTERNS.pagamento, element: <PagamentoPage /> },
      { path: ROUTE_PATTERNS.pedido, element: <PedidoPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
