import type { CreateAxiosDefaults } from 'axios'
import type { IAxiosRetryConfig } from 'axios-retry'
import { stringify } from 'qs'
import { isHttpSuccess } from './shared'
import type { RequestOption } from './type'

export function createDefaultOptions<
  ResponseData,
  ApiData = ResponseData,
  State extends Record<string, unknown> = Record<string, unknown>,
>(options?: Partial<RequestOption<ResponseData, ApiData, State>>) {
  const opts: RequestOption<ResponseData, ApiData, State> = {
    defaultState: {} as State,
    transform: (response) => response.data as unknown as ApiData,
    transformBackendResponse: (response) => response.data as unknown as ApiData,
    onRequest: (config) => config,
    isBackendSuccess: (_response) => true,
    onBackendFail: () => Promise.resolve(),
    onError: () => undefined,
  }

  if (!options?.transform) {
    // v2 alias; removed in v3. Callers may still pass only this field.
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- supported until the v3 removal
    const legacyTransform = options?.transformBackendResponse
    if (legacyTransform) opts.transform = legacyTransform
  }

  Object.assign(opts, options)

  return opts
}

export function createRetryOptions(config?: Partial<CreateAxiosDefaults>) {
  const retryConfig: IAxiosRetryConfig = {
    retries: 0,
  }

  Object.assign(retryConfig, config)

  return retryConfig
}

export function createAxiosConfig(config?: Partial<CreateAxiosDefaults>) {
  const TEN_SECONDS = 10 * 1000

  const axiosConfig: CreateAxiosDefaults = {
    timeout: TEN_SECONDS,
    headers: {
      'Content-Type': 'application/json',
    },
    validateStatus: isHttpSuccess,
    paramsSerializer: (params) => {
      return stringify(params)
    },
  }

  Object.assign(axiosConfig, config)

  return axiosConfig
}
