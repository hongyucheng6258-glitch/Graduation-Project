// A challenge and its answer must always be replaced together.
export function createCaptchaLoader(form, captcha, request) {
  return async function refresh() {
    if (captcha.loading) return
    form.captchaId = ''
    form.captchaCode = ''
    Object.assign(captcha, { loading: true, failed: false, mode: '', image: '', expression: '' })
    try {
      const data = await request()
      const math = data?.mode === 'math'
      if (!data?.captchaId || !(math ? data.expression : data.image)) {
        captcha.failed = true
        return
      }
      form.captchaId = data.captchaId
      captcha.mode = math ? 'math' : 'image'
      captcha.expression = math ? data.expression : ''
      captcha.image = math ? '' : data.image
    } catch {
      captcha.failed = true
    } finally {
      captcha.loading = false
    }
  }
}
