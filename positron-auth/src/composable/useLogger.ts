/**
 * Logger utility class
 * @author gabidut
 */

export const useLogger = (context: string) => {

  const log = (...args: any[]) => {
    printWithFormat('#3b82f6', '', ...args)
  }

  const error = (...args: any[]) => {
    printWithFormat('#ef4444', ' ❌', ...args)
  }

  const warn = (...args: any[]) => {
    printWithFormat('#f59e0b', ' ⚠️', ...args)
  }

  const debug = (...args: any[]) => {
    printWithFormat('#1f7720', ' 📚', ...args)
  }

  function printWithFormat(bgcolor: string, preContext: string, ...args: any[]) {
    console.log(
      `%c${context}${preContext}%c`,
      `background:${bgcolor};color:#fff;padding:2px 6px;border-radius:4px;font-weight:bold;`,
      'color:#e5e7eb;padding-left:6px;',
      ...args,
    )
  }

  return {log, error, warn, debug}
}
