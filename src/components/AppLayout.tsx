import { Link, Outlet } from 'react-router-dom'
import { paths } from '../routePaths'

/** Base layout: skip link, header, main landmark and footer. */
export function AppLayout() {
  return (
    <div className="app">
      <a className="skip-link" href="#conteudo">
        Ir para o conteúdo
      </a>

      <header className="app__header">
        <div className="container">
          <Link className="app__brand" to={paths.home()}>
            Débitos Veiculares
          </Link>
        </div>
      </header>

      <main id="conteudo" className="app__main container">
        <Outlet />
      </main>

      <footer className="app__footer">
        <div className="container">
          <p>Consulte os débitos do seu veículo pela placa.</p>
        </div>
      </footer>
    </div>
  )
}
