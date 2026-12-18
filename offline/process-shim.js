// sherpa-onnx 的 wasm 是 Node 目标构建（文件读写直接走 node:fs），
      // 给个最小 process 让它走 Node 分支，实际文件操作由离线包的内存文件系统接住。
      if (typeof window.process !== 'object') {
        window.process = {
          versions: { node: '22.23.2' },
          type: 'browser',
          env: { NODE_ENV: 'production' },
          argv: [],
          platform: 'linux',
          browser: true,
          cwd: function () { return '/' },
          chdir: function () {},
          on: function () {},
          once: function () {},
          off: function () {},
          removeListener: function () {},
          removeAllListeners: function () {},
          nextTick: function (fn) { Promise.resolve().then(function () { fn() }) },
          exit: function () {},
          binding: function (name) {
            if (name === 'constants') {
              return {
                fs: {
                  O_RDONLY: 0, O_WRONLY: 1, O_RDWR: 2, O_CREAT: 64, O_EXCL: 128,
                  O_NOCTTY: 256, O_TRUNC: 512, O_APPEND: 1024, O_DIRECTORY: 65536,
                  O_NOFOLLOW: 131072, O_SYNC: 1052672, O_DSYNC: 4096, O_NONBLOCK: 2048,
                  S_IFMT: 61440, S_IFREG: 32768, S_IFDIR: 16384, S_IFCHR: 8192,
                  S_IFBLK: 24576, S_IFIFO: 4096, S_IFLNK: 40960, S_IFSOCK: 49152
                }
              }
            }
            return {}
          },
          reallyExit: function () {},
          umask: function () { return 18 },
          memoryUsage: function () { return {} },
          hrtime: function () { return [0, 0] }
        }
      }
