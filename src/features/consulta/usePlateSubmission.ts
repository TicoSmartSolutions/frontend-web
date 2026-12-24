import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiClient } from '../../api'
import { paths } from '../../routePaths'
import { consultaLocationState } from './consultaLocationState'
import { normalizePlate } from './plate'

export interface UsePlateSubmissionResult {
  /** Creates the query for an already validated plate and opens its page. */
  submit: (placa: string) => Promise<void>
  isSubmitting: boolean
  /** Error of the last submission, or null. */
  error: unknown
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

/**
 * Sends the plate to the api-gateway and navigates to the tracking page of
 * the returned protocol. Both 200 and 202 go there: the page loads (and, if
 * still pending, polls) the result by protocol.
 */
export function usePlateSubmission(): UsePlateSubmissionResult {
  const navigate = useNavigate()
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [error, setError] = useState<unknown>(null)
  const controllerRef = useRef<AbortController | null>(null)
  const inFlightRef = useRef<boolean>(false)

  // Cancels the call when the screen unmounts.
  useEffect(() => {
    return () => controllerRef.current?.abort()
  }, [])

  const submit = useCallback(
    async (placa: string): Promise<void> => {
      if (inFlightRef.current) {
        return
      }
      inFlightRef.current = true
      const controller = new AbortController()
      controllerRef.current = controller
      setIsSubmitting(true)
      setError(null)

      try {
        const { consulta } = await apiClient.criarConsulta(
          normalizePlate(placa),
          { signal: controller.signal },
        )
        navigate(paths.consulta(consulta.protocolo), {
          state: consultaLocationState(normalizePlate(placa)),
        })
      } catch (caught) {
        if (controller.signal.aborted || isAbortError(caught)) {
          return
        }
        setError(caught)
      } finally {
        inFlightRef.current = false
        if (!controller.signal.aborted) {
          setIsSubmitting(false)
        }
      }
    },
    [navigate],
  )

  return { submit, isSubmitting, error }
}
