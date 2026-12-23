const path = require('node:path');
const HtmlWebpackPlugin = require('html-webpack-plugin');

module.exports = {
  entry: './park/main.ts',
  output: {
    path: path.join(__dirname, 'dist/client'),
    publicPath: '/park/',
    filename: 'bounce.[contenthash:12].js',
    clean: true,
  },
  module: {
    rules: [{
      test: /\.ts$/,
      loader: 'ts-loader',
      options: { compilerOptions: { module: 'esnext', sourceMap: false } },
    }],
  },
  resolve: { extensions: ['.ts', '.js'] },
  plugins: [new HtmlWebpackPlugin({ template: 'park/index.html' })],
};
