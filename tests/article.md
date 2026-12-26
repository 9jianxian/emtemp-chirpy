# 记录一次界面改版

这个例子覆盖 **重点**、*斜体*、~~旧内容~~、`inline` 和 [站内链接](#图文排版)。第一处引用[^note]，第二处引用[^other]。

## 图文排版

### 列表与引用

- 设计草图
  - [x] 确认配色
  - [ ] 核对图标
- 整理反馈

1. 安装
2. 验证

> 正文中的引用
>
> > 引用中的第二层

> [!TIP]
> 可以使用键盘操作。

> [!NOTE]
> 提示信息

> [!WARNING]
> 请预留时间。

> [!CAUTION]
> 注意备份。

#### 数据表格

| 组件 | 状态 | 备注 |
| :--- | :---: | ---: |
| 第一栏 | 正常 | LongUnbrokenValueThatExceedsTheAvailableWidthAndMustScrollInsideTheTableWrapperNotTheEntirePage_012345678901234567890123456789 |

##### 图片与说明

![横图](/blog/samples/landscape.svg)
_湖边的日落_

![竖图](/blog/samples/portrait.svg)

![透明小图](/blog/samples/icon.svg)

###### 折叠与分隔线

<details><summary>展开原始记录</summary>记录内容</details>

---

## 代码示例

```js
const label = 'Chirpy';
console.log(label);
```

```sass
@import
  "colors/light-typography",
  "colors/dark-typography";
```

```scss
$space: 1rem;
.card { padding: $space; }
```

```vue
<template><p>{{ title }}</p></template>
<script>const title = 'Chirpy'</script>
<style>p { color: navy }</style>
```

```sh
echo "hello"
```

```dockerfile
FROM alpine:latest
RUN echo "hello"
```

```nginx
server { listen 80; }
```

```ini
[app]
debug=true
```

```lua
local x = 1
```

```kt
val title = "Chirpy"
```

```dart
void main() { print('Hi'); }
```

```ts
let text: string = "hello"
```

```php
<?php echo "Hello";
```

```c++
int main() { return 0; }
```

```c#
string text = "hello";
```

```yml
title: "Chirpy"
```

```not-a-parser
<img src=x onerror=alert(1)>
```

```
plain <text> & data
```

```python
# 复制时保留空行、缩进和长行
def example():

    return "012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789"
```

## 图表与公式

$$x^2 + y^2 = z^2$$

```mermaid
graph LR; A-->B
```

[^note]: 第一条脚注
[^other]: 第二条脚注
