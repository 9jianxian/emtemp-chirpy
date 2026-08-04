const fs = require('fs-extra');
const path = require('path');

async function copyFiles() {
  // 目标根目录 _site/chirpy
  const distRoot = path.join('_site', 'chirpy');
  const distAssets = path.join(distRoot, 'assets');

  // 清空旧目录，创建目标文件夹
  await fs.emptyDir('_site');
  await fs.ensureDir(distAssets);

  // 1. 复制根目录所有 .php 文件 → _site/chirpy/
  const rootFiles = await fs.readdir('./');
  for (const file of rootFiles) {
    if (path.extname(file) === '.php') {
      await fs.copy(file, path.join(distRoot, file), { overwrite: true });
    }
  }

  // 2. 复制根目录 preview.jpg → _site/chirpy/preview.jpg
  if (await fs.pathExists('preview.jpg')) {
    await fs.copy('preview.jpg', path.join(distRoot, 'preview.jpg'), { overwrite: true });
    console.log('✅ 已复制 preview.jpg');
  } else {
    console.log('ℹ️ 未找到 preview.jpg，跳过');
  }

  // 3. 复制静态资源文件夹 fonts / images / lib，排除 site.webmanifest
  const copyDirs = ['fonts', 'images', 'lib'];
  for (const dir of copyDirs) {
    const src = path.join('assets', dir);
    const dest = path.join(distAssets, dir);
    await fs.copy(src, dest, {
      overwrite: true,
      filter: file => {
        // 过滤掉 favicons/site.webmanifest
        if (file.includes(path.join('images', 'favicons', 'site.webmanifest'))) {
          return false;
        }
        return true;
      }
    });
  }
  console.log('✅ PHP、静态资源、preview.jpg 复制完成，输出目录：_site/chirpy（已过滤 site.webmanifest）');
}

copyFiles().catch(err => {
  console.error('❌ 复制失败：', err);
  process.exit(1);
});