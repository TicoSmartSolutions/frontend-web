import { Link, useLocation, useParams } from 'react-router-dom'
import { isSearchFailedError } from '../api'
import { ErrorMessage } from '../components/ErrorMessage'
import { ConsultaLoading } from '../features/consulta/ConsultaLoading'
import { ConsultaResultado } from '../features/consulta/ConsultaResultado'
import {
  messageFromLocationState,
  plateFromLocationState,
} from '../features/consulta/consultaLocationState'
import { useConsultaTracking } from '../features/consulta/useConsultaTracking'
import { usePlateSubmission } from '../features/consulta/usePlateSubmission'
import { paths } from '../routePaths'
import type { RouteParams } from '../routePaths'

/** Tracking page: polls the query by protocol and shows its final state. */
export function ConsultaPage() {
  const { protocolo } = useParams<keyof RouteParams>()
  const { state } = useLocation()
  const { consulta, mensagem, error, isLoading, retry } =
    useConsultaTracking(protocolo)
  const newQuery = usePlateSubmission()

  // The message of the submission wins over the polling one ("already
  // running"); without it (protocol search, direct link) the `GET` one is
  // used. Before any message the generic loading text stays.
  const pendingMessage = messageFromLocationState(state) ?? mensagem ?? undefined

  // A query that ended in `ERRO` stays failed: following it again never
  // works, so "Tentar novamente" starts a new query for the same plate.
  const searchFailed = isSearchFailedError(error)
  const placa = plateFromLocationState(state)
  const startNewQuery =
    searchFailed && placa !== null ? () => void newQuery.submit(placa) : null
  const onRetry = searchFailed ? startNewQuery ?? undefined : retry

  return (
    <section data-testid="page-consulta">
      <h1>Débitos do veículo</h1>

      {isLoading && (
        <ConsultaLoading
          message={pendingMessage}
          protocolo={pendingMessage === undefined ? undefined : protocolo}
        />
      )}

      {error !== null && (
        <div data-testid="consulta-error">
          <ErrorMessage
            error={error}
            title="Não foi possível obter a consulta"
            onRetry={onRetry}
            isRetrying={newQuery.isSubmitting}
          />
          {searchFailed && startNewQuery === null && (
            <p data-testid="consulta-error-nova-consulta-hint">
              Não foi possível refazer a consulta daqui. Faça uma nova consulta
              informando a placa.
            </p>
          )}
        </div>
      )}

      {newQuery.error !== null && (
        <div data-testid="consulta-retry-error">
          <ErrorMessage
            error={newQuery.error}
            title="Não foi possível iniciar uma nova consulta"
          />
        </div>
      )}

      {consulta !== null && (
        <ConsultaResultado consulta={consulta} onRetryPagamentos={retry} />
      )}

      {!isLoading && (
        <p>
          <Link to={paths.home()} data-testid="nova-consulta">
            Fazer nova consulta
          </Link>
        </p>
      )}
    </section>
  )
}
