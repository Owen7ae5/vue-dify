import type { AnyNodeDefinition } from './registry/types'
import agent from '../definitions/agent'
import agentV2 from '../definitions/agent-v2'
import answer from '../definitions/answer'
import assigner from '../definitions/assigner'
import code from '../definitions/code'
import datasource from '../definitions/datasource'
import datasourceEmpty from '../definitions/datasource-empty'
import documentExtractor from '../definitions/document-extractor'
import end from '../definitions/end'
import httpRequest from '../definitions/http-request'
import humanInput from '../definitions/human-input'
import ifElse from '../definitions/if-else'
import iteration from '../definitions/iteration'
import iterationStart from '../definitions/iteration-start'
import knowledgeIndex from '../definitions/knowledge-index'
import knowledgeRetrieval from '../definitions/knowledge-retrieval'
import listOperator from '../definitions/list-operator'
import llm from '../definitions/llm'
import loop from '../definitions/loop'
import loopEnd from '../definitions/loop-end'
import loopStart from '../definitions/loop-start'
import note from '../definitions/note'
import parameterExtractor from '../definitions/parameter-extractor'
import questionClassifier from '../definitions/question-classifier'
import start from '../definitions/start'
import startPlaceholder from '../definitions/start-placeholder'
import templateTransform from '../definitions/template-transform'
import tool from '../definitions/tool'
import triggerPlugin from '../definitions/trigger-plugin'
import triggerSchedule from '../definitions/trigger-schedule'
import triggerWebhook from '../definitions/trigger-webhook'
import variableAggregator from '../definitions/variable-aggregator'

/** 显式收集各节点目录，避免 glob 扫到 core / ui 造成循环初始化。 */
export function loadDefinitions(): AnyNodeDefinition[] {
  return [
    agent,
    agentV2,
    answer,
    assigner,
    code,
    datasource,
    datasourceEmpty,
    documentExtractor,
    end,
    httpRequest,
    humanInput,
    ifElse,
    iteration,
    iterationStart,
    knowledgeIndex,
    knowledgeRetrieval,
    listOperator,
    llm,
    loop,
    loopEnd,
    loopStart,
    note,
    parameterExtractor,
    questionClassifier,
    start,
    startPlaceholder,
    templateTransform,
    tool,
    triggerPlugin,
    triggerSchedule,
    triggerWebhook,
    variableAggregator,
  ]
}
