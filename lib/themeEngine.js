const ThemeEngine = (() => {
  const DEFAULT_THEME = 'light';

  const PRESETS = {
    light: {
      name: '明亮模式',
      description: '清新明亮的日间主题',
      colors: {
        primary: '#2196F3',
        primaryDark: '#1976D2',
        primaryLight: '#64B5F6',
        secondary: '#9C27B0',
        secondaryDark: '#7B1FA2',
        accent: '#FF9800',
        danger: '#F44336',
        dangerDark: '#D32F2F',
        success: '#4CAF50',
        successDark: '#388E3C',
        warning: '#FFC107',
        warningDark: '#FFA000',
        background: '#FAFAFA',
        backgroundAlt: '#FFFFFF',
        surface: '#FFFFFF',
        textPrimary: '#212121',
        textSecondary: '#757575',
        textHint: '#BDBDBD',
        textInverse: '#FFFFFF',
        border: '#E0E0E0',
        borderLight: '#F5F5F5',
        divider: '#EEEEEE',
        shadow: 'rgba(0, 0, 0, 0.1)',
        overlay: 'rgba(0, 0, 0, 0.5)',
        gradientStart: '#2196F3',
        gradientEnd: '#21CBF3'
      },
      typography: {
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
        fontSizeBase: '14px',
        fontSizeSmall: '12px',
        fontSizeLarge: '16px',
        fontSizeTitle: '18px',
        fontWeightNormal: 400,
        fontWeightMedium: 500,
        fontWeightBold: 600,
        lineHeight: 1.5
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px'
      },
      borderRadius: {
        sm: '4px',
        md: '8px',
        lg: '12px',
        full: '9999px'
      },
      shadows: {
        sm: '0 1px 3px rgba(0, 0, 0, 0.08)',
        md: '0 4px 6px rgba(0, 0, 0, 0.1)',
        lg: '0 10px 25px rgba(0, 0, 0, 0.15)',
        xl: '0 20px 40px rgba(0, 0, 0, 0.2)'
      },
      transitions: {
        fast: '0.15s ease',
        normal: '0.3s ease',
        slow: '0.5s ease'
      },
      charts: {
        background: '#FFFFFF',
        text: '#212121',
        grid: '#E0E0E0',
        border: '#BDBDBD',
        colors: ['#2196F3', '#4CAF50', '#FF9800', '#E91E63', '#9C27B0', '#00BCD4', '#8BC34A', '#FF5722']
      }
    },
    dark: {
      name: '暗黑模式',
      description: '护眼舒适的夜间主题',
      colors: {
        primary: '#64B5F6',
        primaryDark: '#42A5F5',
        primaryLight: '#90CAF9',
        secondary: '#CE93D8',
        secondaryDark: '#BA68C8',
        accent: '#FFB74D',
        danger: '#EF5350',
        dangerDark: '#E53935',
        success: '#66BB6A',
        successDark: '#43A047',
        warning: '#FFD54F',
        warningDark: '#FFC107',
        background: '#121212',
        backgroundAlt: '#1E1E1E',
        surface: '#2D2D2D',
        textPrimary: '#FFFFFF',
        textSecondary: '#B0B0B0',
        textHint: '#757575',
        textInverse: '#212121',
        border: '#424242',
        borderLight: '#333333',
        divider: '#424242',
        shadow: 'rgba(0, 0, 0, 0.3)',
        overlay: 'rgba(0, 0, 0, 0.7)',
        gradientStart: '#64B5F6',
        gradientEnd: '#81D4FA'
      },
      typography: {
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
        fontSizeBase: '14px',
        fontSizeSmall: '12px',
        fontSizeLarge: '16px',
        fontSizeTitle: '18px',
        fontWeightNormal: 400,
        fontWeightMedium: 500,
        fontWeightBold: 600,
        lineHeight: 1.5
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px'
      },
      borderRadius: {
        sm: '4px',
        md: '8px',
        lg: '12px',
        full: '9999px'
      },
      shadows: {
        sm: '0 1px 3px rgba(0, 0, 0, 0.3)',
        md: '0 4px 6px rgba(0, 0, 0, 0.4)',
        lg: '0 10px 25px rgba(0, 0, 0, 0.5)',
        xl: '0 20px 40px rgba(0, 0, 0, 0.6)'
      },
      transitions: {
        fast: '0.15s ease',
        normal: '0.3s ease',
        slow: '0.5s ease'
      },
      charts: {
        background: '#2D2D2D',
        text: '#FFFFFF',
        grid: '#424242',
        border: '#616161',
        colors: ['#64B5F6', '#66BB6A', '#FFB74D', '#F48FB1', '#CE93D8', '#4DD0E1', '#AED581', '#FF8A65']
      }
    },
    minimal: {
      name: '极简模式',
      description: '简约清爽的阅读友好主题',
      colors: {
        primary: '#333333',
        primaryDark: '#1A1A1A',
        primaryLight: '#666666',
        secondary: '#666666',
        secondaryDark: '#4D4D4D',
        accent: '#888888',
        danger: '#E53935',
        dangerDark: '#C62828',
        success: '#43A047',
        successDark: '#2E7D32',
        warning: '#F9A825',
        warningDark: '#F57F17',
        background: '#FFFFFF',
        backgroundAlt: '#F9F9F9',
        surface: '#FFFFFF',
        textPrimary: '#1A1A1A',
        textSecondary: '#666666',
        textHint: '#999999',
        textInverse: '#FFFFFF',
        border: '#E5E5E5',
        borderLight: '#F0F0F0',
        divider: '#E5E5E5',
        shadow: 'rgba(0, 0, 0, 0.05)',
        overlay: 'rgba(0, 0, 0, 0.4)',
        gradientStart: '#333333',
        gradientEnd: '#666666'
      },
      typography: {
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans SC", sans-serif',
        fontSizeBase: '14px',
        fontSizeSmall: '12px',
        fontSizeLarge: '16px',
        fontSizeTitle: '18px',
        fontWeightNormal: 400,
        fontWeightMedium: 500,
        fontWeightBold: 600,
        lineHeight: 1.6
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px'
      },
      borderRadius: {
        sm: '2px',
        md: '4px',
        lg: '6px',
        full: '9999px'
      },
      shadows: {
        sm: 'none',
        md: 'none',
        lg: 'none',
        xl: 'none'
      },
      transitions: {
        fast: '0.1s ease',
        normal: '0.2s ease',
        slow: '0.3s ease'
      },
      charts: {
        background: '#FFFFFF',
        text: '#1A1A1A',
        grid: '#E5E5E5',
        border: '#CCCCCC',
        colors: ['#333333', '#666666', '#999999', '#444444', '#777777', '#555555', '#888888', '#222222']
      }
    },
    gradient: {
      name: '渐变模式',
      description: '活力四射的渐变色彩主题',
      colors: {
        primary: '#667eea',
        primaryDark: '#5a67d8',
        primaryLight: '#9f7aea',
        secondary: '#f093fb',
        secondaryDark: '#e879f9',
        accent: '#f5576c',
        danger: '#fc8181',
        dangerDark: '#f56565',
        success: '#68d391',
        successDark: '#48bb78',
        warning: '#fbd38d',
        warningDark: '#f6ad55',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        backgroundAlt: '#FFFFFF',
        surface: '#FFFFFF',
        textPrimary: '#2D3748',
        textSecondary: '#718096',
        textHint: '#A0AEC0',
        textInverse: '#FFFFFF',
        border: '#E2E8F0',
        borderLight: '#F7FAFC',
        divider: '#E2E8F0',
        shadow: 'rgba(0, 0, 0, 0.1)',
        overlay: 'rgba(0, 0, 0, 0.5)',
        gradientStart: '#667eea',
        gradientEnd: '#764ba2'
      },
      typography: {
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
        fontSizeBase: '14px',
        fontSizeSmall: '12px',
        fontSizeLarge: '16px',
        fontSizeTitle: '18px',
        fontWeightNormal: 400,
        fontWeightMedium: 500,
        fontWeightBold: 600,
        lineHeight: 1.5
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px'
      },
      borderRadius: {
        sm: '6px',
        md: '12px',
        lg: '16px',
        full: '9999px'
      },
      shadows: {
        sm: '0 2px 8px rgba(102, 126, 234, 0.15)',
        md: '0 4px 16px rgba(102, 126, 234, 0.2)',
        lg: '0 8px 32px rgba(102, 126, 234, 0.25)',
        xl: '0 16px 48px rgba(102, 126, 234, 0.3)'
      },
      transitions: {
        fast: '0.2s ease',
        normal: '0.3s ease',
        slow: '0.5s ease'
      },
      charts: {
        background: '#FFFFFF',
        text: '#2D3748',
        grid: '#E2E8F0',
        border: '#CBD5E0',
        colors: ['#667eea', '#f093fb', '#f5576c', '#4facfe', '#43e97b', '#fa709a', '#fee140', '#30cfd0']
      }
    }
  };

  let currentThemeName = DEFAULT_THEME;
  let customTheme = null;
  let listeners = [];

  function getPreset(name) {
    return PRESETS[name] || PRESETS[DEFAULT_THEME];
  }

  function getCurrentTheme() {
    if (currentThemeName === 'custom' && customTheme) {
      return customTheme;
    }
    return getPreset(currentThemeName);
  }

  function mergeWithDefault(theme) {
    const defaultTheme = getPreset(DEFAULT_THEME);
    return deepMerge(defaultTheme, theme);
  }

  function deepMerge(target, source) {
    const result = { ...target };
    for (const key in source) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        result[key] = deepMerge(result[key] || {}, source[key]);
      } else {
        result[key] = source[key];
      }
    }
    return result;
  }

  function generateCSSVariables(theme) {
    const variables = [];

    function processObject(obj, prefix = '') {
      for (const [key, value] of Object.entries(obj)) {
        const varName = prefix ? `${prefix}-${key}` : key;
        if (typeof value === 'object' && !Array.isArray(value)) {
          processObject(value, varName);
        } else if (typeof value === 'string' || typeof value === 'number') {
          const cssName = varName.replace(/([A-Z])/g, '-$1').toLowerCase();
          variables.push(`  --${cssName}: ${value};`);
        }
      }
    }

    processObject(theme);
    return variables.join('\n');
  }

  function applyTheme(theme) {
    const cssVariables = generateCSSVariables(theme);
    const styleId = 'theme-engine-vars';

    let styleEl = document.getElementById(styleId);
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }

    styleEl.textContent = `:root {\n${cssVariables}\n}`;

    document.documentElement.setAttribute('data-theme', currentThemeName);

    notifyListeners(theme);
  }

  async function setTheme(name) {
    if (!PRESETS[name] && name !== 'custom') {
      console.warn(`未知主题: ${name}，使用默认主题`);
      name = DEFAULT_THEME;
    }

    currentThemeName = name;
    const theme = getCurrentTheme();
    applyTheme(theme);

    try {
      await chrome.storage.local.set({
        themeSettings: {
          name: currentThemeName,
          custom: customTheme
        }
      });
    } catch (error) {
      console.error('保存主题设置失败:', error);
    }

    return theme;
  }

  function setCustomTheme(theme) {
    customTheme = mergeWithDefault(theme);
    currentThemeName = 'custom';
    applyTheme(customTheme);
    return customTheme;
  }

  async function loadTheme() {
    try {
      const result = await chrome.storage.local.get(['themeSettings']);
      if (result.themeSettings) {
        currentThemeName = result.themeSettings.name || DEFAULT_THEME;
        customTheme = result.themeSettings.custom;
      }
    } catch (error) {
      console.error('加载主题设置失败:', error);
    }

    const theme = getCurrentTheme();
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => applyTheme(theme));
    } else {
      applyTheme(theme);
    }

    return theme;
  }

  function subscribe(callback) {
    listeners.push(callback);
    return () => {
      listeners = listeners.filter(l => l !== callback);
    };
  }

  function notifyListeners(theme) {
    listeners.forEach(listener => listener(theme, currentThemeName));
  }

  function getPresetNames() {
    return Object.keys(PRESETS);
  }

  function getPresetList() {
    return Object.entries(PRESETS).map(([name, preset]) => ({
      name,
      displayName: preset.name,
      description: preset.description,
      colors: preset.colors
    }));
  }

  function getColor(name) {
    const theme = getCurrentTheme();
    const parts = name.split('.');
    let value = theme;
    for (const part of parts) {
      if (value && typeof value === 'object') {
        value = value[part];
      } else {
        return null;
      }
    }
    return value;
  }

  function getChartTheme() {
    const theme = getCurrentTheme();
    return {
      ...theme.charts,
      colors: theme.charts.colors
    };
  }

  function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : null;
  }

  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => {
      const hex = Math.max(0, Math.min(255, Math.round(x))).toString(16);
      return hex.length === 1 ? '0' + hex : hex;
    }).join('');
  }

  function lightenColor(hex, amount) {
    const rgb = hexToRgb(hex);
    if (!rgb) return hex;
    return rgbToHex(
      rgb.r + (255 - rgb.r) * amount,
      rgb.g + (255 - rgb.g) * amount,
      rgb.b + (255 - rgb.b) * amount
    );
  }

  function darkenColor(hex, amount) {
    const rgb = hexToRgb(hex);
    if (!rgb) return hex;
    return rgbToHex(
      rgb.r * (1 - amount),
      rgb.g * (1 - amount),
      rgb.b * (1 - amount)
    );
  }

  return {
    DEFAULT_THEME,
    PRESETS,
    getPreset,
    getCurrentTheme,
    setTheme,
    setCustomTheme,
    loadTheme,
    subscribe,
    getPresetNames,
    getPresetList,
    getColor,
    getChartTheme,
    hexToRgb,
    rgbToHex,
    lightenColor,
    darkenColor,
    generateCSSVariables
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ThemeEngine;
}
