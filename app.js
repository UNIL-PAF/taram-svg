const express = require('express')
const bodyParser = require('body-parser')
const plot = require('./plot')
const fs = require('fs')

const version = "1.0.0"

/*
  Load 'my_config.js' if it's available
*/
let config;

try {
  if (fs.existsSync('./my_config.js')) {
    config = require('./my_config')
  }else{
    config = require("./config")
  }
} catch(err) {
  console.error(err)
}

const app = express()
app.use(bodyParser.json({limit: '10mb'}));
app.use(bodyParser.urlencoded({limit: '10mb', extended: true}));

/*
Structure of the request body:
{
  outputPath: "34/54",
  echartsOptions: {...}
  height: 300, //default is 300
  width: 500  // default is 500
}
*/

app.post('/pdf', (req, res) => {
  const pdfPath = req.body.outputPath + '/' + config.fileName + '.pdf'
  const width = req.body.width || 800
  const heigth = req.body.height || 300
  const pdfWidth = req.body.pdfWidth || 600

  if(config.debug === true){
      console.log("PDF")
      console.log(pdfPath)
      //console.log(req.body)
  }

  try {
    const svgString = plot.createSvg({...req.body, width: width, height: heigth})
    const pdfHeightWidthRatio = heigth / width
    const outStream = plot.svgToPdf(svgString, config.rootPath + pdfPath, pdfWidth, pdfHeightWidthRatio)
    res.type('text/plain')
    outStream.on('finish', () => res.send(pdfPath));
    // without this handler a failing write (e.g. missing directory) crashes the whole server
    outStream.on('error', (err) => {
      console.error(err)
      if (!res.headersSent) res.status(500).send('Could not write pdf [' + pdfPath + ']: ' + err.message)
    });
  } catch (err) {
    console.error(err)
    res.status(500).type('text/plain').send('Could not create pdf: ' + err.message)
  }
})

app.post('/svg', (req, res) => {
  let svgPath = undefined
  let svgOut = undefined
  if(req.body.outputPath){
     svgPath = req.body.outputPath + '/' + config.fileName + '.svg'
     svgOut = config.rootPath + svgPath
  }else if(req.query.path){
      svgPath = req.query.path
      svgOut = config.rootPath + svgPath
  }else{
    svgPath = "/tmp/a.svg"
    svgOut = svgPath
  }

  const svgString = plot.createSvg(req.body)
  fs.writeFileSync(svgOut, svgString, 'utf-8');
  res.type('text/plain')
  res.send(svgPath)
})

app.post('/png', (req, res) => {
    let svgPath = undefined
    let svgOut = undefined
    if(req.body.outputPath){
        svgPath = req.body.outputPath + '/' + config.fileName + '.png'
        svgOut = config.rootPath + svgPath
    }else if(req.query.path){
        svgPath = req.query.path
        svgOut = config.rootPath + svgPath
    }else{
        svgPath = "/tmp/a.png"
        svgOut = svgPath
    }

    const canvas = plot.createPng(req.body)
    // strip off the data: url prefix to get just the base64-encoded bytes
    var data = canvas.toDataURL().replace(/^data:image\/\w+;base64,/, "");
    var buf = Buffer.from(data, 'base64');
    fs.writeFile(svgOut, buf, () => {
        res.type('text/plain')
        res.send(svgPath)
    });
})

app.get('/version', (req, res) => {
    res.type('text/plain')
    res.send(version)
})

app.use((req, res) => {
    res.type('text/plain')
    res.status(404)
    res.send('404 Not found')
})

app.listen(config.port, () => console.log(`PAF analysis SVG is on Port ${config.port} Ctrl + C to Stop `))
