export const EXAMPLE_DSL = `version: 0.7.0
kind: app
app:
  name: 示例工作流
  mode: workflow
  description: ''
  icon: 🤖
  icon_type: emoji
  icon_background: '#FFEAD5'
  use_icon_as_answer_icon: false
workflow:
  version: '0.1'
  graph:
    nodes:
      - id: '1732007415808'
        type: custom
        data:
          type: start
          title: 开始
          desc: ''
          variables:
            - variable: query
              label: Query
              type: paragraph
              required: true
              max_length: 1000
        position:
          x: 80
          'y': 282
        positionAbsolute:
          x: 80
          'y': 282
        width: 244
        height: 90
        sourcePosition: right
        targetPosition: left
        zIndex: 0
      - id: '1732007415809'
        type: custom
        data:
          type: llm
          title: LLM
          desc: ''
          model:
            provider: ''
            name: ''
            mode: chat
            completion_params:
              temperature: 0.7
          prompt_template:
            - role: system
              text: 你是一个助手。请回答 {{#1732007415808.query#}}
          context:
            enabled: false
            variable_selector: []
          vision:
            enabled: false
        position:
          x: 420
          'y': 282
        positionAbsolute:
          x: 420
          'y': 282
        width: 244
        height: 90
        sourcePosition: right
        targetPosition: left
        zIndex: 3
      - id: '1732007415810'
        type: custom
        data:
          type: end
          title: 结束
          desc: ''
          outputs:
            - variable: result
              value_selector:
                - '1732007415809'
                - text
        position:
          x: 760
          'y': 282
        positionAbsolute:
          x: 760
          'y': 282
        width: 244
        height: 90
        sourcePosition: right
        targetPosition: left
        zIndex: 6
    edges:
      - id: 1732007415808-source-1732007415809-target
        source: '1732007415808'
        sourceHandle: source
        target: '1732007415809'
        targetHandle: target
        type: custom
        zIndex: 0
        data:
          sourceType: start
          targetType: llm
          isInIteration: false
          isInLoop: false
      - id: 1732007415809-source-1732007415810-target
        source: '1732007415809'
        sourceHandle: source
        target: '1732007415810'
        targetHandle: target
        type: custom
        zIndex: 0
        data:
          sourceType: llm
          targetType: end
          isInIteration: false
          isInLoop: false
    viewport:
      x: 0
      'y': 0
      zoom: 0.7
  features: {}
  environment_variables: []
  conversation_variables: []
dependencies: []
`
