// mode-toggle.js
// 完整的明暗模式切换管理类，支持系统偏好、会话存储、跨组件通知

class ModeToggle {
  static get MODE_KEY() {
    return "mode";
  }

  static get MODE_ATTR() {
    return "data-mode";
  }

  static get DARK_MODE() {
    return "dark";
  }

  static get LIGHT_MODE() {
    return "light";
  }

  static get ID() {
    return "mode-toggle";
  }

  constructor() {
    // 初始化时根据已有状态或系统偏好设置
    if (!this.currentModeAttribute && this.modeStatus === ModeToggle.DARK_MODE) {
      this.setDark();
    } else {
      this.setLight();
    }

    if (this.hasMode) {
      if (this.isDarkMode) {
        if (!this.isSysDarkPrefer) {
          this.setDark();
        }
      } else {
        if (this.isSysDarkPrefer) {
          this.setLight();
        }
      }
    }

    const self = this;
    this.sysDarkPrefers.addEventListener("change", () => {
      if (self.hasMode) {
        if (self.isDarkMode) {
          if (!self.isSysDarkPrefer) {
            self.setDark();
          }
        } else {
          if (self.isSysDarkPrefer) {
            self.setLight();
          }
        }
        self.clearMode();
      }
      self.notify();
    });
  }

  get currentModeAttribute() {
    return document.documentElement.getAttribute(ModeToggle.MODE_ATTR);
  }

  get sysDarkPrefers() {
    return window.matchMedia("(prefers-color-scheme: dark)");
  }

  get isSysDarkPrefer() {
    return this.sysDarkPrefers.matches;
  }

  get isDarkMode() {
    return this.mode === ModeToggle.DARK_MODE;
  }

  get isLightMode() {
    return this.mode === ModeToggle.LIGHT_MODE;
  }

  get hasMode() {
    return this.mode != null;
  }

  get mode() {
    return sessionStorage.getItem(ModeToggle.MODE_KEY);
  }

  get modeStatus() {
    if (this.isDarkMode || (!this.hasMode && this.isSysDarkPrefer)) {
      return ModeToggle.DARK_MODE;
    } else {
      return ModeToggle.LIGHT_MODE;
    }
  }
  get prismLink() {
    return document.querySelector('#prism');
  }
  setDark() {
    document.documentElement.setAttribute(ModeToggle.MODE_ATTR, ModeToggle.DARK_MODE);
    sessionStorage.setItem(ModeToggle.MODE_KEY, ModeToggle.DARK_MODE);
    // 保持与旧版 body.dark-mode 兼容（如果样式需要）
    document.body.classList.toggle("dark-mode", true);
    this.prismLink.href='/content/templates/chirpy/css/prism_dark.css';
  }

  setLight() {
    document.documentElement.setAttribute(ModeToggle.MODE_ATTR, ModeToggle.LIGHT_MODE);
    sessionStorage.setItem(ModeToggle.MODE_KEY, ModeToggle.LIGHT_MODE);
    document.body.classList.toggle("dark-mode", false);
    this.prismLink.href = '/content/templates/chirpy/css/prism.css';
  }

  clearMode() {
    document.documentElement.removeAttribute(ModeToggle.MODE_ATTR);
    sessionStorage.removeItem(ModeToggle.MODE_KEY);
    document.body.classList.remove("dark-mode");
  }

  // 通知其他插件（如评论系统）主题已改变
  notify() {
    // 若存在 halo 对象，调用其 flipMode 方法
    // if (typeof halo !== "undefined" && halo.flipMode) {
    //   halo.flipMode();
    // }
    window.postMessage(
      {
        direction: ModeToggle.ID,
        message: this.modeStatus
      },
      "*"
    );
  }

  flipMode() {
    if (this.hasMode) {
      if (this.isDarkMode) {
        this.setLight();
      } else {
        this.setDark();
      }
    } else {
      if (this.isSysDarkPrefer) {
        this.setLight();
      } else {
        this.setDark();
      }
    }
    this.notify();
  }
}

// 导出类的单例实例（也可选择导出类本身）
export default new ModeToggle();