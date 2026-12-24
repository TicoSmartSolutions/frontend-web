import { Link } from 'react-router-dom'
import { paths } from '../routePaths'

/** Fallback for unknown URLs. */
export function NotFoundPage() {
  return (
    <section data-testid="page-not-found">
      <h1>Página não encontrada</h1>
      <p>O endereço acessado não existe.</p>
      <Link className="button" to={paths.home()}>
        Voltar ao início
      </Link>
    </section>
  )
}
