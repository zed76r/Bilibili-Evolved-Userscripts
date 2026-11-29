import { StreamSaverLibrary } from '@/core/runtime-library'
import { Toast } from '@/core/toast'
import { logError } from '@/core/utils/log'
import { DownloadVideoOutput } from '../types'

const serviceWorkerMessage =
  '需要浏览器允许来自 jimmywarting.github.io (StreamSaver 的网站) 的第三方 cookie, 详细原因见 <a href="https://github.com/jimmywarting/StreamSaver.js?#how-does-it-work" target="blank">How does it work</a>'
export const streamSaverOutput: DownloadVideoOutput = {
  name: 'steamSaver',
  displayName: 'StreamSaver',
  description: `使用 StreamSaver 输出到本地文件, 下载过程中请勿关闭页面. 注意: ${serviceWorkerMessage}, 否则弹出的链接点击后会没有反应.`,
  runAction: async action => {
    const streamSaver = await StreamSaverLibrary
    const fragments = action.infos.flatMap(it => it.titledFragments)
    const toast = Toast.show(
      fragments
        .map((f, index) => `<a class="link" data-index="${index}">${lodash.escape(f.title)}</a>`)
        .join('\n'),
      '下载视频',
    )
    const element = await toast.element
    dqa(element, 'a[data-index]').forEach((link: HTMLAnchorElement) => {
      link.addEventListener('click', async () => {
        const { title, url } = fragments[link.dataset.index]
        const progress = Toast.info(`正在下载 ${lodash.escape(title)}…`, '下载视频')
        try {
          const response = await fetch(url)
          if (!response.ok) {
            await response.body?.cancel()
            throw new Error(`下载请求失败（HTTP ${response.status}）`)
          }
          if (!response.body) {
            throw new Error('下载响应没有内容')
          }
          // DASH 片段的大小是按码率估算的，不能作为下载响应的 Content-Length。
          const size = Number(response.headers.get('Content-Length'))
          const fileStream = streamSaver.createWriteStream(title, {
            size: size > 0 && !response.headers.has('Content-Encoding') ? size : undefined,
          })
          // Safari Userscripts can provide chunks from another realm, which StreamSaver rejects.
          const bytes = new TransformStream<Uint8Array, Uint8Array>({
            transform(chunk, controller) {
              controller.enqueue(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength))
            },
          })
          await response.body.pipeThrough(bytes).pipeTo(fileStream)
        } catch (error) {
          logError(error)
        } finally {
          progress.close()
        }
      })
    })
  },
}
