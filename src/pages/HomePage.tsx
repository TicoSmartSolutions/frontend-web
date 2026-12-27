import { useNavigate } from 'react-router-dom'
import { ErrorMessage } from '../components/ErrorMessage'
import { PlateForm } from '../features/consulta/PlateForm'
import { ProtocolForm } from '../features/consulta/ProtocolForm'
import { usePlateSubmission } from '../features/consulta/usePlateSubmission'
import { paths } from '../routePaths'

/**
 * Home: plate form that starts a query and protocol form that opens the
 * tracking page of an existing one.
 */
export function HomePage() {
  const { submit, isSubmitting, error } = usePlateSubmission()
  const navigate = useNavigate()

  return (
    <section data-testid="page-home">
      <h1>Consulte os débitos do seu veículo</h1>
      <p>Informe a placa para ver IPVA e multas em aberto.</p>

      <PlateForm onSubmit={submit} disabled={isSubmitting} />

      {error !== null && (
        <div className="consulta-form-error" data-testid="consulta-submit-error">
          <ErrorMessage error={error} title="Não foi possível consultar" />
        </div>
      )}

      <ProtocolForm
        onSubmit={(protocolo) => navigate(paths.consulta(protocolo))}
      />
    </section>
  )
}
