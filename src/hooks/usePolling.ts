import { useCallback, useEffect, useRef, useState } from 'react'
import { POLLING_INTERVAL_MS } from '../config'

export interface UsePollingOptions<T> {
  /** Loads the current state; receives a signal aborted on unmount. */
  fetcher: (signal: AbortSignal) => Promise<T>
  /** Returns true when the state is final and polling must stop. */
  isFinal: (value: T) => boolean
  /** Delay between the end of a call and the start of the next one. */
  intervalMs?: number
  /** Set to false to keep the hook idle (e.g. missing route param). */
  enabled?: boolean
  /** Changing it discards the current state and starts a new polling. */
  resetKey?: string
}

export interface UsePollingResult<T> {
  /** Last value received, or null before the first response. */
  data: T | null
  /** Error of the last call; polling stops when it happens. */
  error: unknown
  /** True from the start until a final state or an error is reached. */
  isPolling: boolean
  /** Starts again after an error or a final state (e.g. "try again"). */
  restart: () => void
}

interface PollingState<T> {
  /** Identifies the run this state belongs to (see `resetKey`/`restart`). */
  runKey: string
  data: T | null
  error: unknown
  /** Final state reached or error raised: no more calls are scheduled. */
  done: boolean
}

function initialState<T>(runKey: string): PollingState<T> {
  return { runKey, data: null, error: null, done: false }
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

/**
 * Polls `fetcher` until `isFinal` returns true, an error happens or the
 * component unmounts (Observer: the screen subscribes to the latest state).
 *
 * Calls never overlap: the next one is only scheduled after the previous one
 * settles, and an in-flight call is aborted on unmount.
 */
export function usePolling<T>(options: UsePollingOptions<T>): UsePollingResult<T> {
  const {
    fetcher,
    isFinal,
    intervalMs = POLLING_INTERVAL_MS,
    enabled = true,
    resetKey = '',
  } = options

  const [runId, setRunId] = useState<number>(0)
  const runKey = `${resetKey}#${runId}`
  const [stored, setStored] = useState<PollingState<T>>(() =>
    initialState<T>(runKey),
  )

  // A state from a previous run (other key or restart) counts as not started.
  const current = stored.runKey === runKey ? stored : initialState<T>(runKey)

  // Latest options, so inline functions do not restart the polling.
  const latest = useRef({ fetcher, isFinal, intervalMs })
  useEffect(() => {
    latest.current = { fetcher, isFinal, intervalMs }
  })

  useEffect(() => {
    if (!enabled) {
      return undefined
    }

    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined

    // One iteration: call, publish the result and decide whether to continue.
    const poll = async (): Promise<void> => {
      try {
        const value = await latest.current.fetcher(controller.signal)
        if (controller.signal.aborted) {
          return
        }
        const done = latest.current.isFinal(value)
        setStored({ runKey, data: value, error: null, done })
        if (!done) {
          timer = setTimeout(() => void poll(), latest.current.intervalMs)
        }
      } catch (caught) {
        if (controller.signal.aborted || isAbortError(caught)) {
          return
        }
        setStored((previous) => ({
          runKey,
          data: previous.runKey === runKey ? previous.data : null,
          error: caught,
          done: true,
        }))
      }
    }

    void poll()

    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [enabled, runKey])

  const restart = useCallback(() => setRunId((value) => value + 1), [])

  return {
    data: current.data,
    error: current.error,
    isPolling: enabled && !current.done,
    restart,
  }
}
