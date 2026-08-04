module.exports = {
  plugins: [
    require('cssnano')({
      preset: ['default', {
        discardComments: { removeAll: true }, // 删除全部注释
        normalizeWhitespace: true,
        minifyFontValues: true,
        colormin: true
      }]
    })
  ]
}