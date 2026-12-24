import { ErrorMessage } from '../components/ErrorMessage'
import { PlateForm } from '../features/consulta/PlateForm'
import { usePlateSubmission } from '../features/consulta/usePlateSubmission'

/** Home: plate form that starts a query and opens its tracking page. */
export function HomePage() {
  const { submit, isSubmitting, error } = usePlateSubmission()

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
    </section>
  )
}
