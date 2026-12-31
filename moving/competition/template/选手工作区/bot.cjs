// 仅演示接口，两个角色都不按键。
module.exports = function createBot(map) {
  return {
    next(state) {
      const idle = () => ({x:0, z:0, use:false, lock:false, jump:false, charge:false})
      return [idle(), idle()]
    }
  }
}
