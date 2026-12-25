import {defineConfig} from 'vite-plus';

export default defineConfig(({mode}) => {
  const offline = mode === 'offline';
  return {
    base: './',
    build: {
      modulePreload: offline ? false : {polyfill:false},
      outDir: offline ? 'offline' : 'dist',
      assetsDir: offline ? '' : 'assets',
      assetsInlineLimit: offline ? file => file.endsWith('.mp3') || file.endsWith('fir.webp') || file.includes('/exhibition/') : 4096,
      rolldownOptions: {
        output: {
          codeSplitting: offline ? false : {
            groups: [
              {name:'three-core', test:/[\\/]three[\\/]build[\\/]three\.core\.js$/},
              {name:'three-renderer', test:/[\\/]three[\\/]build[\\/]three\.module\.js$/}
            ]
          }
        }
      }
    },
    // Browsers restrict external modules, WebGL textures and fetch on file://.
    // Only the optional local preview embeds these. The web build stays split.
    plugins: offline ? [{
      name:'local-file-preview',
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          const entry = Object.values(bundle).find(item => item.type === 'chunk' && item.isEntry);
          const html = bundle['index.html'];
          html.source = html.source.replace(/<script type="module"[^>]*><\/script>/,
            () => '<script type="module">' + entry.code.replace(/<\/script/gi,'<\\/script') + '</script>')
            .replace('<link rel="stylesheet" crossorigin', '<link rel="stylesheet"');
          delete bundle[entry.fileName];
        }
      }
    }] : []
  };
});
