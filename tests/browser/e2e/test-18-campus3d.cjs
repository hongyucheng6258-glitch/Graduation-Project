const { checkWalk } = require('../system-campus-outdoors.cjs')
const h = require('./helpers.cjs')

async function run(browser) {
  let count = 0
  await checkWalk(browser, async (name, page) => {
    const shot = await h.screenshot(page, '18-campus3d', 'walk-' + ++count)
    h.record('18-3D功能', name, 'PASS', '', shot)
  })
}
module.exports = { run }
