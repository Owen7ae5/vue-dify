import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import type { ResponseType } from './type'

export function getContentType(config: InternalAxiosRequestConfig) {
  const contentType = config.headers.get('Content-Type')
  if (typeof contentType === 'string' && contentType) return contentType

  return 'application/json'
}

/**
 * check if http status is success
 *
 * @param status
 */
export function isHttpSuccess(status: number) {
  const isSuccessCode = status >= 200 && status < 300
  return isSuccessCode || status === 304
}

/**
 * is response json
 *
 * @param response axios response
 */
export function isResponseJson(response: AxiosResponse) {
  const { responseType } = response.config

  return responseType === 'json' || responseType === undefined
}

export async function transformResponse(response: AxiosResponse) {
  const responseType = (response.config.responseType ?? 'json') as ResponseType
  if (responseType === 'json') return

  const contentType: unknown = response.headers['content-type']
  const isJson = typeof contentType === 'string' && contentType.includes('application/json')
  if (!isJson) return

  if (responseType === 'blob') {
    await transformBlobToJson(response)
  }

  if (responseType === 'arrayBuffer') {
    transformArrayBufferToJson(response)
  }
}

function parseJsonText(value: string): unknown {
  const parsed: unknown = JSON.parse(value)
  return parsed
}

export async function transformBlobToJson(response: AxiosResponse) {
  try {
    let data: unknown = response.data

    if (typeof data === 'string') {
      data = parseJsonText(data)
    }

    if (data instanceof Blob) {
      data = parseJsonText(await data.text())
    }

    response.data = data
  } catch {
    return
  }
}

export function transformArrayBufferToJson(response: AxiosResponse) {
  try {
    let data: unknown = response.data

    if (typeof data === 'string') {
      data = parseJsonText(data)
    }

    if (data instanceof ArrayBuffer) {
      data = parseJsonText(new TextDecoder().decode(data))
    }

    response.data = data
  } catch {
    return
  }
}
