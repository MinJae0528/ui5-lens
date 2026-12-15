# 생성자 "만드는 형태": 필수 인자 누락 조사 (2026-12-15)

기준: ui5.sap.com 1.154.0 공식 api.json 을 이 앱이 정규화한 자료(`npm run build:data` 결과, `public/data/v/1.154/lib/*.json.gz`). 생성자(`ctor`)가 있는 클래스 2,071개를 모두 검사했다. 다른 버전은 검사하지 못했다(확인 못 함).

## 결론

- 고치기 전, 필수 인자가 "만드는 형태"에서 빠진 클래스는 정확히 **173개**였다. 식별자(sId·sID·id)와 설정 객체(mSettings·settings) 외에 필수 인자가 하나라도 있는 클래스다.
- 고친 뒤 `newSnippet` 결과가 달라진 클래스도 정확히 173개로, 같은 집합이다(이전·이후 코드를 2,071개 전부에 돌려 비교). 나머지 1,898개는 글자 하나 달라지지 않았다.
- `sap.m.Button`·`sap.ui.model.json.JSONModel` 은 이 173개에 **들어 있지 않다**(인자가 모두 선택). 그래서 기존 형태 그대로다.

## 분류

| 필수 인자의 위치 | 클래스 수 |
|---|---|
| 첫 인자가 필수 위치 인자 | 171 |
| 첫 인자가 선택(필수가 뒤에 있음) | 2 |

| 누락된 필수 인자의 자료형 | 클래스 수 |
|---|---|
| sap.* 클래스 타입 포함(모델·컨텍스트·라우터 등) | 78 |
| object 만 | 40 |
| 그 밖(array·number·boolean·Element·SourceType 등) | 37 |
| string 만 | 18 |

| 누락된 필수 인자 개수 | 클래스 수 |
|---|---|
| 1개 | 98 |
| 2개 | 38 |
| 3개 | 27 |
| 4개 | 5 |
| 5개 | 2 |
| 8개 | 1 |
| 7개 | 1 |
| 6개 | 1 |

| 공개 범위 | 클래스 수 |
|---|---|
| public | 108 |
| restricted | 28 |
| public (deprecated) | 25 |
| protected | 8 |
| restricted (deprecated) | 3 |
| protected (deprecated) | 1 |

| 라이브러리(앞 두 마디) | 클래스 수 |
|---|---|
| sap.ui | 119 |
| sap.suite | 12 |
| sap.apf | 11 |
| sap.ushell | 8 |
| sap.m | 5 |
| sap.f | 3 |
| sap.fe | 3 |
| sap.gantt | 3 |
| module:… | 3 |
| jQuery.sap | 2 |
| sap.collaboration | 1 |
| sap.insights | 1 |
| sap.sac | 1 |
| sap.zen | 1 |

- 필수 인자 앞에 선택 인자가 있는 클래스 2개: `sap.ui.model.odata.type.Int64`(?oFormatOptions, oConstraints), `sap.ui.model.xml.XMLTreeBinding`(?oModel, Path, …). 위치 인자라서 앞 선택 인자도 자리표시로 보여야 뒤 인자가 제자리에 놓인다.
- 필수 식별자(sId)가 있고 설정 객체가 없는 클래스 4개(`sap.apf.utils.FilterAnd`, `FilterOr`, `sap.insights.CardProvider`, `sap.ui.base.Event`): sId 는 컨트롤 ID 가 아니라 다른 뜻(예: 이벤트 ID)일 수 있어 "myId" 대신 자리표시로 보인다.

## 고친 방식

- 위치 순서대로, 마지막 필수 인자까지 모두 보인다. 필수 인자 뒤의 선택 인자는 생략(기존 방침 유지).
- 값은 만들지 않고 공식 이름과 자료형만 `/* 이름: 자료형 */` 로 보인다. 앞쪽 선택 인자는 `/* 이름?: 자료형 */`. 자료형이 없으면 `/* 이름 */`.
- 식별자는 기존대로 `"myId"`, 설정 객체는 `{ /* mSettings */ }`.
- 화면의 "실행해 확인하지 않음" 표시와 UI 구조·문구는 그대로다. 같은 함수를 쓰는 "써 보기"의 sap.ui.define 형태에도 같은 필수 인자를 보인다.
- 자리표시를 쉼표로 이어 붙인 형태는 그대로 복사하면 JavaScript 문법 오류다(예: `f(/* a */, /* b */)`). 실행 가능한 예가 아니라 "무엇을 넣어야 하는지" 보이는 형태다.

## 전체 목록 (173개)

`고친 뒤 만드는 형태` 는 생성자 탭에 나오는 문장이다.

| 클래스 | 공개 범위 | 생성자 인자 (? = 선택) | 고친 뒤 만드는 형태 |
|---|---|---|---|
| sap.apf.Api | public, deprecated | oComponent:sap.apf.Component\|sap.apf.base.Component, ?inject:Object, ?manifests:Object\|sap.ui.core.Manifest | `var oApi = new sap.apf.Api(/* oComponent: sap.apf.Component\|sap.apf.base.Component */);` |
| sap.apf.core.MessageObject | public, deprecated | oConfig:object | `var oMessageObject = new sap.apf.core.MessageObject(/* oConfig: object */);` |
| sap.apf.core.ReadRequest | public, deprecated | oInject:object, oRequest:object\|string, sService:string, sEntityType:string | `var oReadRequest = new sap.apf.core.ReadRequest(/* oInject: object */, /* oRequest: object\|string */, /* sService: string */, /* sEntityType: string */);` |
| sap.apf.core.ReadRequestByRequiredFilter | public, deprecated | oInject:object, oRequest:object\|string, sService:string, sEntityType:string | `var oReadRequestByRequiredFilter = new sap.apf.core.ReadRequestByRequiredFilter(/* oInject: object */, /* oRequest: object\|string */, /* sService: string */, /* sEntityType: string */);` |
| sap.apf.ui.Instance | restricted, deprecated | oInject:object | `var oInstance = new sap.apf.ui.Instance(/* oInject: object */);` |
| sap.apf.ui.representations.representationInterface | public, deprecated | dependencies:sap.apf.ui.representations.RepresentationInterfaceProxy, configuration:object | `var orepresentationInterface = new sap.apf.ui.representations.representationInterface(/* dependencies: sap.apf.ui.representations.RepresentationInterfaceProxy */, /* configuration: object */);` |
| sap.apf.ui.representations.RepresentationInterfaceProxy | public, deprecated | oCoreApi:sap.apf.core.Instance, oUiApi:sap.apf.ui.Instance | `var oRepresentationInterfaceProxy = new sap.apf.ui.representations.RepresentationInterfaceProxy(/* oCoreApi: sap.apf.core.Instance */, /* oUiApi: sap.apf.ui.Instance */);` |
| sap.apf.utils.Filter | public, deprecated | oMessageHandler:sap.apf.core.MessageHandler | `var oFilter = new sap.apf.utils.Filter(/* oMessageHandler: sap.apf.core.MessageHandler */);` |
| sap.apf.utils.FilterAnd | public, deprecated | oMessageHandler:sap.apf.core.MessageHandler, sId:string | `var oFilterAnd = new sap.apf.utils.FilterAnd(/* oMessageHandler: sap.apf.core.MessageHandler */, /* sId: string */);` |
| sap.apf.utils.FilterExpression | public, deprecated | oMessageHandler:sap.apf.core.MessageHandler, oExpression:object | `var oFilterExpression = new sap.apf.utils.FilterExpression(/* oMessageHandler: sap.apf.core.MessageHandler */, /* oExpression: object */);` |
| sap.apf.utils.FilterOr | public, deprecated | oMessageHandler:sap.apf.core.MessageHandler, sId:string, oAnd:sap.apf.utils.FilterAnd | `var oFilterOr = new sap.apf.utils.FilterOr(/* oMessageHandler: sap.apf.core.MessageHandler */, /* sId: string */, /* oAnd: sap.apf.utils.FilterAnd */);` |
| sap.collaboration.components.fiori.sharing.attachment.Attachment | public | name:string, mimeType:string, url:string | `var oAttachment = new sap.collaboration.components.fiori.sharing.attachment.Attachment(/* name: string */, /* mimeType: string */, /* url: string */);` |
| sap.f.FlexibleColumnLayoutSemanticHelper | public | oFlexibleColumnLayout:sap.f.FlexibleColumnLayout, oSettings:object | `var oFlexibleColumnLayoutSemanticHelper = new sap.f.FlexibleColumnLayoutSemanticHelper(/* oFlexibleColumnLayout: sap.f.FlexibleColumnLayout */, /* oSettings: object */);` |
| sap.f.routing.TargetHandler | public | closeDialogs:boolean | `var oTargetHandler = new sap.f.routing.TargetHandler(/* closeDialogs: boolean */);` |
| sap.f.routing.Targets | public | oOptions:object | `var oTargets = new sap.f.routing.Targets(/* oOptions: object */);` |
| sap.fe.navigation.NavError | public | errorCode:string | `var oNavError = new sap.fe.navigation.NavError(/* errorCode: string */);` |
| sap.fe.test.ListReport | public | oPageDefinition:object, ?_aInAdditionalPageDefinitions:object | `var oListReport = new sap.fe.test.ListReport(/* oPageDefinition: object */);` |
| sap.fe.test.ObjectPage | public | oPageDefinition:object, ?_aAdditionalPageDefinitions:object | `var oObjectPage = new sap.fe.test.ObjectPage(/* oPageDefinition: object */);` |
| sap.gantt.misc.AxisOrdinal | public | aElementArray:array, aScaleArray:array, nViewBandWidth:number, nViewRangeStart:number, nViewRangeEnd:number, nZoomRate:number, nZoomOrigin:number, nPadding:number | `var oAxisOrdinal = new sap.gantt.misc.AxisOrdinal(/* aElementArray: array */, /* aScaleArray: array */, /* nViewBandWidth: number */, /* nViewRangeStart: number */, /* nViewRangeEnd: number */, /* nZoomRate: number */, /* nZoomOrigin: number */, /* nPadding: number */);` |
| sap.gantt.misc.AxisTime | public | timeRange:array, viewRange:array, zoomRate:number, zoomOrigin:number, viewOffset:number, locale:object, oZoomStrategy:array | `var oAxisTime = new sap.gantt.misc.AxisTime(/* timeRange: array */, /* viewRange: array */, /* zoomRate: number */, /* zoomOrigin: number */, /* viewOffset: number */, /* locale: object */, /* oZoomStrategy: array */);` |
| sap.gantt.simple.PrintConfig | public | printConfiguartionObject:object | `var oPrintConfig = new sap.gantt.simple.PrintConfig(/* printConfiguartionObject: object */);` |
| sap.insights.CardProvider | public | sId:string, aCards:sap.insights.CardsChannel.Card[] | `var oCardProvider = new sap.insights.CardProvider(/* sId: string */, /* aCards: sap.insights.CardsChannel.Card[] */);` |
| sap.m.GrowingEnablement | protected | oControl:sap.m.ListBase | `var oGrowingEnablement = new sap.m.GrowingEnablement(/* oControl: sap.m.ListBase */);` |
| sap.m.p13n.MetadataHelper | public | aProperties:sap.m.p13n.MetadataObject[] | `var oMetadataHelper = new sap.m.p13n.MetadataHelper(/* aProperties: sap.m.p13n.MetadataObject[] */);` |
| sap.m.routing.RouteMatchedHandler | public, deprecated | router:sap.ui.core.routing.Router, ?closeDialogs:boolean | `var oRouteMatchedHandler = new sap.m.routing.RouteMatchedHandler(/* router: sap.ui.core.routing.Router */);` |
| sap.m.routing.TargetHandler | public | closeDialogs:boolean | `var oTargetHandler = new sap.m.routing.TargetHandler(/* closeDialogs: boolean */);` |
| sap.m.routing.Targets | public | oOptions:object | `var oTargets = new sap.m.routing.Targets(/* oOptions: object */);` |
| sap.sac.df.model.MemberFilter | restricted | aInternalKey:string[], aKey:string[], aText:string[], ?sOperator:sap.ui.model.FilterOperator, ?oHierarchyInfo:Object | `var oMemberFilter = new sap.sac.df.model.MemberFilter(/* aInternalKey: string[] */, /* aKey: string[] */, /* aText: string[] */);` |
| sap.suite.ui.commons.imageeditor.CropCustomShapeHistoryItem | public | mProperties:object | `var oCropCustomShapeHistoryItem = new sap.suite.ui.commons.imageeditor.CropCustomShapeHistoryItem(/* mProperties: object */);` |
| sap.suite.ui.commons.imageeditor.CropEllipseHistoryItem | public | mProperties:object | `var oCropEllipseHistoryItem = new sap.suite.ui.commons.imageeditor.CropEllipseHistoryItem(/* mProperties: object */);` |
| sap.suite.ui.commons.imageeditor.CropRectangleHistoryItem | public | mProperties:object | `var oCropRectangleHistoryItem = new sap.suite.ui.commons.imageeditor.CropRectangleHistoryItem(/* mProperties: object */);` |
| sap.suite.ui.commons.imageeditor.FilterHistoryItem | public | mProperties:object | `var oFilterHistoryItem = new sap.suite.ui.commons.imageeditor.FilterHistoryItem(/* mProperties: object */);` |
| sap.suite.ui.commons.imageeditor.FlipHistoryItem | public | mProperties:object | `var oFlipHistoryItem = new sap.suite.ui.commons.imageeditor.FlipHistoryItem(/* mProperties: object */);` |
| sap.suite.ui.commons.imageeditor.ResizeHistoryItem | public | mProperties:object | `var oResizeHistoryItem = new sap.suite.ui.commons.imageeditor.ResizeHistoryItem(/* mProperties: object */);` |
| sap.suite.ui.commons.imageeditor.RotateHistoryItem | public | mProperties:object | `var oRotateHistoryItem = new sap.suite.ui.commons.imageeditor.RotateHistoryItem(/* mProperties: object */);` |
| sap.suite.ui.commons.networkgraph.layout.LayoutTask | public | fnPromiseCallback:function(function,function,sap.suite.ui.commons.networkgraph.layout.LayoutTask) | `var oLayoutTask = new sap.suite.ui.commons.networkgraph.layout.LayoutTask(/* fnPromiseCallback: function(function,function,sap.suite.ui.commons.networkgraph.layout.LayoutTask) */);` |
| sap.suite.ui.commons.networkgraph.util.Dijkstra | public | oGraph:sap.suite.ui.commons.networkgraph.Graph, oSourceNode:sap.suite.ui.commons.networkgraph.Node, ?oSettings:object | `var oDijkstra = new sap.suite.ui.commons.networkgraph.util.Dijkstra(/* oGraph: sap.suite.ui.commons.networkgraph.Graph */, /* oSourceNode: sap.suite.ui.commons.networkgraph.Node */);` |
| sap.suite.ui.commons.TimelineNavigator | public | oDomRef:Element, aItemDomRefs:Element[], ?bNotInTabChain:boolean, aRows:Element[] | `var oTimelineNavigator = new sap.suite.ui.commons.TimelineNavigator(/* oDomRef: Element */, /* aItemDomRefs: Element[] */, /* bNotInTabChain?: boolean */, /* aRows: Element[] */);` |
| sap.suite.ui.commons.util.HtmlElement | protected | sName:string | `var oHtmlElement = new sap.suite.ui.commons.util.HtmlElement(/* sName: string */);` |
| sap.suite.ui.commons.util.HtmlElementRenderer | protected | oHtmlElement:sap.suite.ui.commons.util.HtmlElement | `var oHtmlElementRenderer = new sap.suite.ui.commons.util.HtmlElementRenderer(/* oHtmlElement: sap.suite.ui.commons.util.HtmlElement */);` |
| jQuery.sap.log.Logger | public, deprecated | sDefaultComponent:string | `var oLogger = new jQuery.sap.log.Logger(/* sDefaultComponent: string */);` |
| jQuery.sap.Version | public, deprecated | vMajor:int\|string\|any[]\|jQuery.sap.Version, iMinor:int, iPatch:int, sSuffix:string | `var oVersion = new jQuery.sap.Version(/* vMajor: int\|string\|any[]\|jQuery.sap.Version */, /* iMinor: int */, /* iPatch: int */, /* sSuffix: string */);` |
| module:sap/base/i18n/LanguageTag | public | sLanguageTag:string | `var oLanguageTag = new module:sap/base/i18n/LanguageTag(/* sLanguageTag: string */);` |
| module:sap/base/util/Version | public | vMajor:int\|string\|any[]\|module:sap/base/util/Version, ?iMinor:int, ?iPatch:int, ?sSuffix:string | `var oVersion = new module:sap/base/util/Version(/* vMajor: int\|string\|any[]\|module:sap/base/util/Version */);` |
| module:sap/ui/util/_URL | restricted | url:string, ?base:string | `var o_URL = new module:sap/ui/util/_URL(/* url: string */);` |
| sap.ui.base.Event | public | sId:string, oSource:SourceType, oParameters:ParamsType | `var oEvent = new sap.ui.base.Event(/* sId: string */, /* oSource: SourceType */, /* oParameters: ParamsType */);` |
| sap.ui.base.Interface | public | oObject:sap.ui.base.Object, aMethods:string[] | `var oInterface = new sap.ui.base.Interface(/* oObject: sap.ui.base.Object */, /* aMethods: string[] */);` |
| sap.ui.base.ManagedObjectMetadata | public | sClassName:string, oClassInfo:object | `var oManagedObjectMetadata = new sap.ui.base.ManagedObjectMetadata(/* sClassName: string */, /* oClassInfo: object */);` |
| sap.ui.base.ManagedObjectMetadata.AggregationForwarder | restricted | oAggregation:object | `var oAggregationForwarder = new sap.ui.base.ManagedObjectMetadata.AggregationForwarder(/* oAggregation: object */);` |
| sap.ui.base.ManagedObjectObserver | restricted | fnCallback:function | `var oManagedObjectObserver = new sap.ui.base.ManagedObjectObserver(/* fnCallback: function */);` |
| sap.ui.base.Metadata | public | sClassName:string, oClassInfo:object | `var oMetadata = new sap.ui.base.Metadata(/* sClassName: string */, /* oClassInfo: object */);` |
| sap.ui.base.ObjectPool | public | oObjectClass:function(new:Object) | `var oObjectPool = new sap.ui.base.ObjectPool(/* oObjectClass: function(new:Object) */);` |
| sap.ui.base.SyncPromise | restricted | fnExecutor:function | `var oSyncPromise = new sap.ui.base.SyncPromise(/* fnExecutor: function */);` |
| sap.ui.core.ComponentMetadata | public | sClassName:string, oClassInfo:object | `var oComponentMetadata = new sap.ui.core.ComponentMetadata(/* sClassName: string */, /* oClassInfo: object */);` |
| sap.ui.core.delegate.ItemNavigation | public | oDomRef:Element, aItemDomRefs:Element[], ?bNotInTabChain:boolean | `var oItemNavigation = new sap.ui.core.delegate.ItemNavigation(/* oDomRef: Element */, /* aItemDomRefs: Element[] */);` |
| sap.ui.core.delegate.ScrollEnablement | protected | oControl:sap.ui.core.Control, sScrollContentDom:string, oConfig:object | `var oScrollEnablement = new sap.ui.core.delegate.ScrollEnablement(/* oControl: sap.ui.core.Control */, /* sScrollContentDom: string */, /* oConfig: object */);` |
| sap.ui.core.ElementMetadata | public | sClassName:string, oClassInfo:object | `var oElementMetadata = new sap.ui.core.ElementMetadata(/* sClassName: string */, /* oClassInfo: object */);` |
| sap.ui.core.html.HTMLElementMetadata | public | sClassName:string, oClassInfo:object | `var oHTMLElementMetadata = new sap.ui.core.html.HTMLElementMetadata(/* sClassName: string */, /* oClassInfo: object */);` |
| sap.ui.core.IntervalTrigger | public | iInterval:int | `var oIntervalTrigger = new sap.ui.core.IntervalTrigger(/* iInterval: int */);` |
| sap.ui.core.Locale | public | sLocale:string | `var oLocale = new sap.ui.core.Locale(/* sLocale: string */);` |
| sap.ui.core.Manifest | public | oManifest:object, ?mOptions:object | `var oManifest = new sap.ui.core.Manifest(/* oManifest: object */);` |
| sap.ui.core.mvc.Controller | public | sName:string | `var oController = new sap.ui.core.mvc.Controller(/* sName: string */);` |
| sap.ui.core.Placeholder | restricted | mParameters:object | `var oPlaceholder = new sap.ui.core.Placeholder(/* mParameters: object */);` |
| sap.ui.core.Popup | public | oContent:sap.ui.core.Control\|sap.ui.core.Element\|Element, ?bModal:boolean, ?bShadow:boolean, ?bAutoClose:boolean | `var oPopup = new sap.ui.core.Popup(/* oContent: sap.ui.core.Control\|sap.ui.core.Element\|Element */);` |
| sap.ui.core.routing.History | public | oHashChanger:sap.ui.core.routing.HashChanger | `var oHistory = new sap.ui.core.routing.History(/* oHashChanger: sap.ui.core.routing.HashChanger */);` |
| sap.ui.core.routing.Route | public | oRouter:sap.ui.core.routing.Router, oConfig:sap.ui.core.routing.$RouteSettings, ?oParent:sap.ui.core.routing.Route | `var oRoute = new sap.ui.core.routing.Route(/* oRouter: sap.ui.core.routing.Router */, /* oConfig: sap.ui.core.routing.$RouteSettings */);` |
| sap.ui.core.routing.Target | public | oOptions:object, oCache:sap.ui.core.routing.TargetCache, ?oParent:sap.ui.core.routing.Target | `var oTarget = new sap.ui.core.routing.Target(/* oOptions: object */, /* oCache: sap.ui.core.routing.TargetCache */);` |
| sap.ui.core.routing.Targets | public | oOptions:object | `var oTargets = new sap.ui.core.routing.Targets(/* oOptions: object */);` |
| sap.ui.core.service.Service | restricted | oServiceContext:sap.ui.core.service.Service.Context | `var oService = new sap.ui.core.service.Service(/* oServiceContext: sap.ui.core.service.Service.Context */);` |
| sap.ui.core.tooltip.TooltipEnablement | restricted | oHost:sap.ui.core.Control, ?oConfig:object | `var oTooltipEnablement = new sap.ui.core.tooltip.TooltipEnablement(/* oHost: sap.ui.core.Control */);` |
| sap.ui.core.util.serializer.HTMLViewSerializer | restricted, deprecated | oView:sap.ui.core.mvc.HTMLView, ?oWindow:object, fnGetControlId:function, fnGetEventHandlerName:function | `var oHTMLViewSerializer = new sap.ui.core.util.serializer.HTMLViewSerializer(/* oView: sap.ui.core.mvc.HTMLView */, /* oWindow?: object */, /* fnGetControlId: function */, /* fnGetEventHandlerName: function */);` |
| sap.ui.core.util.serializer.Serializer | restricted | oRootControl:sap.ui.core.Control\|sap.ui.core.UIArea, serializeDelegate:object, bSkipRoot:boolean, fnSkipAggregations:function, fnSkipElement:function | `var oSerializer = new sap.ui.core.util.serializer.Serializer(/* oRootControl: sap.ui.core.Control\|sap.ui.core.UIArea */, /* serializeDelegate: object */, /* bSkipRoot: boolean */, /* fnSkipAggregations: function */, /* fnSkipElement: function */);` |
| sap.ui.core.util.serializer.ViewSerializer | restricted | oRootControl:sap.ui.core.Control\|sap.ui.core.UIArea, ?oWindow:object, ?sDefaultXmlNamespace:string | `var oViewSerializer = new sap.ui.core.util.serializer.ViewSerializer(/* oRootControl: sap.ui.core.Control\|sap.ui.core.UIArea */);` |
| sap.ui.core.util.serializer.XMLViewSerializer | restricted | oView:sap.ui.core.mvc.XMLView, ?oWindow:object, ?sDefaultXmlNamespace:string, fnGetControlId:function, fnGetEventHandlerName:function | `var oXMLViewSerializer = new sap.ui.core.util.serializer.XMLViewSerializer(/* oView: sap.ui.core.mvc.XMLView */, /* oWindow?: object */, /* sDefaultXmlNamespace?: string */, /* fnGetControlId: function */, /* fnGetEventHandlerName: function */);` |
| sap.ui.core.webc.WebComponentMetadata | public | sClassName:string, oClassInfo:object | `var oWebComponentMetadata = new sap.ui.core.webc.WebComponentMetadata(/* sClassName: string */, /* oClassInfo: object */);` |
| sap.ui.core.ws.SapPcpWebSocket | public | sUrl:string, ?vProtocols:string\|string[] | `var oSapPcpWebSocket = new sap.ui.core.ws.SapPcpWebSocket(/* sUrl: string */);` |
| sap.ui.core.ws.WebSocket | public | sUrl:string, ?vProtocols:string\|string[] | `var oWebSocket = new sap.ui.core.ws.WebSocket(/* sUrl: string */);` |
| sap.ui.model.analytics.AnalyticalBinding | protected, deprecated | oModel:sap.ui.model.Model, sPath:string, ?oContext:object, ?aSorters:sap.ui.model.Sorter[]\|sap.ui.model.Sorter, ?aFilters:sap.ui.model.Filter[]\|sap.ui.model.Filter, ?mParameters:object | `var oAnalyticalBinding = new sap.ui.model.analytics.AnalyticalBinding(/* oModel: sap.ui.model.Model */, /* sPath: string */);` |
| sap.ui.model.analytics.odata4analytics.Dimension | public | oQueryResult:sap.ui.model.analytics.odata4analytics.QueryResult, oProperty:object | `var oDimension = new sap.ui.model.analytics.odata4analytics.Dimension(/* oQueryResult: sap.ui.model.analytics.odata4analytics.QueryResult */, /* oProperty: object */);` |
| sap.ui.model.analytics.odata4analytics.DimensionAttribute | public | oQueryResult:sap.ui.model.analytics.odata4analytics.QueryResult, oProperty:object | `var oDimensionAttribute = new sap.ui.model.analytics.odata4analytics.DimensionAttribute(/* oQueryResult: sap.ui.model.analytics.odata4analytics.QueryResult */, /* oProperty: object */);` |
| sap.ui.model.analytics.odata4analytics.DimensionMemberSetRequest | public | oDimension:sap.ui.model.analytics.odata4analytics.Dimension, oParameterizationRequest:sap.ui.model.analytics.odata4analytics.ParameterizationRequest, bUseMasterData:boolean | `var oDimensionMemberSetRequest = new sap.ui.model.analytics.odata4analytics.DimensionMemberSetRequest(/* oDimension: sap.ui.model.analytics.odata4analytics.Dimension */, /* oParameterizationRequest: sap.ui.model.analytics.odata4analytics.ParameterizationRequest */, /* bUseMasterData: boolean */);` |
| sap.ui.model.analytics.odata4analytics.EntitySet | public | oModel:object, oSchema:object, oContainer:object, oEntitySet:object, oEntityType:object | `var oEntitySet = new sap.ui.model.analytics.odata4analytics.EntitySet(/* oModel: object */, /* oSchema: object */, /* oContainer: object */, /* oEntitySet: object */, /* oEntityType: object */);` |
| sap.ui.model.analytics.odata4analytics.EntityType | public | oModel:object, oSchema:object, oEntityType:object | `var oEntityType = new sap.ui.model.analytics.odata4analytics.EntityType(/* oModel: object */, /* oSchema: object */, /* oEntityType: object */);` |
| sap.ui.model.analytics.odata4analytics.FilterExpression | public | oModel:object, oSchema:object, oEntityType:sap.ui.model.analytics.odata4analytics.EntityType | `var oFilterExpression = new sap.ui.model.analytics.odata4analytics.FilterExpression(/* oModel: object */, /* oSchema: object */, /* oEntityType: sap.ui.model.analytics.odata4analytics.EntityType */);` |
| sap.ui.model.analytics.odata4analytics.Measure | public | oQueryResult:sap.ui.model.analytics.odata4analytics.QueryResult, oProperty:object | `var oMeasure = new sap.ui.model.analytics.odata4analytics.Measure(/* oQueryResult: sap.ui.model.analytics.odata4analytics.QueryResult */, /* oProperty: object */);` |
| sap.ui.model.analytics.odata4analytics.Model | public | oModelReference:object, ?mParameter:object | `var oModel = new sap.ui.model.analytics.odata4analytics.Model(/* oModelReference: object */);` |
| sap.ui.model.analytics.odata4analytics.Model.ReferenceByModel | public | oModel:object | `var oReferenceByModel = new sap.ui.model.analytics.odata4analytics.Model.ReferenceByModel(/* oModel: object */);` |
| sap.ui.model.analytics.odata4analytics.Model.ReferenceByURI | public, deprecated | sURI:string | `var oReferenceByURI = new sap.ui.model.analytics.odata4analytics.Model.ReferenceByURI(/* sURI: string */);` |
| sap.ui.model.analytics.odata4analytics.Model.ReferenceWithWorkaround | public | oModel:object, aWorkaroundID:string[] | `var oReferenceWithWorkaround = new sap.ui.model.analytics.odata4analytics.Model.ReferenceWithWorkaround(/* oModel: object */, /* aWorkaroundID: string[] */);` |
| sap.ui.model.analytics.odata4analytics.Parameter | public | oParameterization:sap.ui.model.analytics.odata4analytics.Parameterization, oProperty:object | `var oParameter = new sap.ui.model.analytics.odata4analytics.Parameter(/* oParameterization: sap.ui.model.analytics.odata4analytics.Parameterization */, /* oProperty: object */);` |
| sap.ui.model.analytics.odata4analytics.Parameterization | public | oEntityType:sap.ui.model.analytics.odata4analytics.EntityType, oEntitySet:sap.ui.model.analytics.odata4analytics.EntitySet | `var oParameterization = new sap.ui.model.analytics.odata4analytics.Parameterization(/* oEntityType: sap.ui.model.analytics.odata4analytics.EntityType */, /* oEntitySet: sap.ui.model.analytics.odata4analytics.EntitySet */);` |
| sap.ui.model.analytics.odata4analytics.ParameterizationRequest | public | oParameterization:sap.ui.model.analytics.odata4analytics.Parameterization | `var oParameterizationRequest = new sap.ui.model.analytics.odata4analytics.ParameterizationRequest(/* oParameterization: sap.ui.model.analytics.odata4analytics.Parameterization */);` |
| sap.ui.model.analytics.odata4analytics.ParameterValueSetRequest | public | oParameter:sap.ui.model.analytics.odata4analytics.Parameter | `var oParameterValueSetRequest = new sap.ui.model.analytics.odata4analytics.ParameterValueSetRequest(/* oParameter: sap.ui.model.analytics.odata4analytics.Parameter */);` |
| sap.ui.model.analytics.odata4analytics.QueryResult | public | oModel:sap.ui.model.analytics.odata4analytics.Model, oEntityType:sap.ui.model.analytics.odata4analytics.EntityType, oEntitySet:sap.ui.model.analytics.odata4analytics.EntitySet, oParameterization:sap.ui.model.analytics.odata4analytics.Parameterization | `var oQueryResult = new sap.ui.model.analytics.odata4analytics.QueryResult(/* oModel: sap.ui.model.analytics.odata4analytics.Model */, /* oEntityType: sap.ui.model.analytics.odata4analytics.EntityType */, /* oEntitySet: sap.ui.model.analytics.odata4analytics.EntitySet */, /* oParameterization: sap.ui.model.analytics.odata4analytics.Parameterization */);` |
| sap.ui.model.analytics.odata4analytics.QueryResultRequest | public | oQueryResult:sap.ui.model.analytics.odata4analytics.QueryResult, ?oParameterizationRequest:sap.ui.model.analytics.odata4analytics.ParameterizationRequest | `var oQueryResultRequest = new sap.ui.model.analytics.odata4analytics.QueryResultRequest(/* oQueryResult: sap.ui.model.analytics.odata4analytics.QueryResult */);` |
| sap.ui.model.analytics.odata4analytics.RecursiveHierarchy | public | oEntityType:sap.ui.model.analytics.odata4analytics.EntityType, oNodeIDProperty:object, oParentNodeIDProperty:object, oNodeLevelProperty:object, oNodeValueProperty:object, oNodeExternalKeyProperty:object | `var oRecursiveHierarchy = new sap.ui.model.analytics.odata4analytics.RecursiveHierarchy(/* oEntityType: sap.ui.model.analytics.odata4analytics.EntityType */, /* oNodeIDProperty: object */, /* oParentNodeIDProperty: object */, /* oNodeLevelProperty: object */, /* oNodeValueProperty: object */, /* oNodeExternalKeyProperty: object */);` |
| sap.ui.model.analytics.odata4analytics.SortExpression | public | oModel:object, oSchema:object, oEntityType:sap.ui.model.analytics.odata4analytics.EntityType | `var oSortExpression = new sap.ui.model.analytics.odata4analytics.SortExpression(/* oModel: object */, /* oSchema: object */, /* oEntityType: sap.ui.model.analytics.odata4analytics.EntityType */);` |
| sap.ui.model.base.ManagedObjectModel | restricted | oObject:sap.ui.base.ManagedObject, ?oData:object | `var oManagedObjectModel = new sap.ui.model.base.ManagedObjectModel(/* oObject: sap.ui.base.ManagedObject */);` |
| sap.ui.model.Binding | public | oModel:sap.ui.model.Model, sPath:string, ?oContext:sap.ui.model.Context, ?mParameters:object | `var oBinding = new sap.ui.model.Binding(/* oModel: sap.ui.model.Model */, /* sPath: string */);` |
| sap.ui.model.ClientContextBinding | public | oModel:sap.ui.model.Model, sPath:string, oContext:sap.ui.model.Context, ?mParameters:object | `var oClientContextBinding = new sap.ui.model.ClientContextBinding(/* oModel: sap.ui.model.Model */, /* sPath: string */, /* oContext: sap.ui.model.Context */);` |
| sap.ui.model.ClientListBinding | protected | oModel:sap.ui.model.Model, sPath:string, oContext:sap.ui.model.Context, ?aSorters:sap.ui.model.Sorter[]\|sap.ui.model.Sorter, ?aFilters:sap.ui.model.Filter[]\|sap.ui.model.Filter, ?mParameters:object | `var oClientListBinding = new sap.ui.model.ClientListBinding(/* oModel: sap.ui.model.Model */, /* sPath: string */, /* oContext: sap.ui.model.Context */);` |
| sap.ui.model.ClientPropertyBinding | protected | oModel:sap.ui.model.Model, sPath:string, oContext:sap.ui.model.Context, ?mParameters:object | `var oClientPropertyBinding = new sap.ui.model.ClientPropertyBinding(/* oModel: sap.ui.model.Model */, /* sPath: string */, /* oContext: sap.ui.model.Context */);` |
| sap.ui.model.ClientTreeBinding | protected | oModel:sap.ui.model.Model, sPath:string, ?oContext:sap.ui.model.Context, ?aApplicationFilters:sap.ui.model.Filter[]\|sap.ui.model.Filter, ?mParameters:object, ?aSorters:sap.ui.model.Sorter[]\|sap.ui.model.Sorter | `var oClientTreeBinding = new sap.ui.model.ClientTreeBinding(/* oModel: sap.ui.model.Model */, /* sPath: string */);` |
| sap.ui.model.Context | public | oModel:sap.ui.model.Model, sPath:string | `var oContext = new sap.ui.model.Context(/* oModel: sap.ui.model.Model */, /* sPath: string */);` |
| sap.ui.model.ContextBinding | public | oModel:sap.ui.model.Model, sPath:string, oContext:sap.ui.model.Context, ?mParameters:object, ?oEvents:object | `var oContextBinding = new sap.ui.model.ContextBinding(/* oModel: sap.ui.model.Model */, /* sPath: string */, /* oContext: sap.ui.model.Context */);` |
| sap.ui.model.Filter | public | vFilterInfo:object\|string\|sap.ui.model.Filter[], ?vOperator:sap.ui.model.FilterOperator\|boolean\|function(any) : boolean, ?vValue1:any, ?vValue2:any | `var oFilter = new sap.ui.model.Filter(/* vFilterInfo: object\|string\|sap.ui.model.Filter[] */);` |
| sap.ui.model.FormatException | public | message:string | `var oFormatException = new sap.ui.model.FormatException(/* message: string */);` |
| sap.ui.model.ListBinding | public | oModel:sap.ui.model.Model, sPath:string, oContext:sap.ui.model.Context, ?aSorters:sap.ui.model.Sorter[]\|sap.ui.model.Sorter, ?aFilters:sap.ui.model.Filter[]\|sap.ui.model.Filter, ?mParameters:object | `var oListBinding = new sap.ui.model.ListBinding(/* oModel: sap.ui.model.Model */, /* sPath: string */, /* oContext: sap.ui.model.Context */);` |
| sap.ui.model.odata.Filter | public, deprecated | sPath:string, aValues:object[], ?bAND:boolean | `var oFilter = new sap.ui.model.odata.Filter(/* sPath: string */, /* aValues: object[] */);` |
| sap.ui.model.odata.ODataAnnotations | public, deprecated | aAnnotationURI:string\|string[], oMetadata:sap.ui.model.odata.ODataMetadata, mParams:object | `var oODataAnnotations = new sap.ui.model.odata.ODataAnnotations(/* aAnnotationURI: string\|string[] */, /* oMetadata: sap.ui.model.odata.ODataMetadata */, /* mParams: object */);` |
| sap.ui.model.odata.ODataContextBinding | public, deprecated | oModel:sap.ui.model.Model, sPath:string, oContext:sap.ui.model.Context, ?mParameters:object | `var oODataContextBinding = new sap.ui.model.odata.ODataContextBinding(/* oModel: sap.ui.model.Model */, /* sPath: string */, /* oContext: sap.ui.model.Context */);` |
| sap.ui.model.odata.ODataListBinding | public, deprecated | oModel:sap.ui.model.odata.ODataModel, sPath:string, oContext:sap.ui.model.Context, ?aSorters:array, ?aFilters:array, ?mParameters:object | `var oODataListBinding = new sap.ui.model.odata.ODataListBinding(/* oModel: sap.ui.model.odata.ODataModel */, /* sPath: string */, /* oContext: sap.ui.model.Context */);` |
| sap.ui.model.odata.ODataMessageParser | public | sServiceUrl:string, oMetadata:sap.ui.model.odata.ODataMetadata, bPersistTechnicalMessages:boolean | `var oODataMessageParser = new sap.ui.model.odata.ODataMessageParser(/* sServiceUrl: string */, /* oMetadata: sap.ui.model.odata.ODataMetadata */, /* bPersistTechnicalMessages: boolean */);` |
| sap.ui.model.odata.ODataMetadata | public | sMetadataURI:string, mParams:object | `var oODataMetadata = new sap.ui.model.odata.ODataMetadata(/* sMetadataURI: string */, /* mParams: object */);` |
| sap.ui.model.odata.ODataMetaModel | public | oMetadata:sap.ui.model.odata.ODataMetadata, ?oAnnotations:sap.ui.model.odata.ODataAnnotations, oDataModel:sap.ui.model.odata.v2.ODataModel | `var oODataMetaModel = new sap.ui.model.odata.ODataMetaModel(/* oMetadata: sap.ui.model.odata.ODataMetadata */, /* oAnnotations?: sap.ui.model.odata.ODataAnnotations */, /* oDataModel: sap.ui.model.odata.v2.ODataModel */);` |
| sap.ui.model.odata.ODataPropertyBinding | public | oModel:sap.ui.model.Model, sPath:string, oContext:sap.ui.model.Context, ?mParameters:object | `var oODataPropertyBinding = new sap.ui.model.odata.ODataPropertyBinding(/* oModel: sap.ui.model.Model */, /* sPath: string */, /* oContext: sap.ui.model.Context */);` |
| sap.ui.model.odata.type.Int64 | public | ?oFormatOptions:sap.ui.model.odata.type.IntTypeFormatOptions, oConstraints:object | `var oInt64 = new sap.ui.model.odata.type.Int64(/* oFormatOptions?: sap.ui.model.odata.type.IntTypeFormatOptions */, /* oConstraints: object */);` |
| sap.ui.model.odata.v2.ODataAnnotations | public | oMetadata:sap.ui.model.odata.ODataMetadata, mOptions:object | `var oODataAnnotations = new sap.ui.model.odata.v2.ODataAnnotations(/* oMetadata: sap.ui.model.odata.ODataMetadata */, /* mOptions: object */);` |
| sap.ui.model.odata.v2.ODataContextBinding | public | oModel:sap.ui.model.odata.v2.ODataModel, sPath:string, ?oContext:sap.ui.model.Context, ?mParameters:object | `var oODataContextBinding = new sap.ui.model.odata.v2.ODataContextBinding(/* oModel: sap.ui.model.odata.v2.ODataModel */, /* sPath: string */);` |
| sap.ui.model.odata.v2.ODataListBinding | public | oModel:sap.ui.model.odata.v2.ODataModel, sPath:string, ?oContext:sap.ui.model.Context, ?aSorters:sap.ui.model.Sorter[]\|sap.ui.model.Sorter, ?aFilters:sap.ui.model.Filter[]\|sap.ui.model.Filter, ?mParameters:object | `var oODataListBinding = new sap.ui.model.odata.v2.ODataListBinding(/* oModel: sap.ui.model.odata.v2.ODataModel */, /* sPath: string */);` |
| sap.ui.model.odata.v2.ODataModel | public | vServiceUrl:string\|object, ?mParameters:Object<string,any> | `var oODataModel = new sap.ui.model.odata.v2.ODataModel(/* vServiceUrl: string\|object */);` |
| sap.ui.model.odata.v4.ODataModel | public | mParameters:object | `var oODataModel = new sap.ui.model.odata.v4.ODataModel(/* mParameters: object */);` |
| sap.ui.model.ParseException | public | message:string | `var oParseException = new sap.ui.model.ParseException(/* message: string */);` |
| sap.ui.model.PropertyBinding | public | oModel:sap.ui.model.Model, sPath:string, oContext:sap.ui.model.Context, ?mParameters:object | `var oPropertyBinding = new sap.ui.model.PropertyBinding(/* oModel: sap.ui.model.Model */, /* sPath: string */, /* oContext: sap.ui.model.Context */);` |
| sap.ui.model.resource.ResourceModel | public | oData:object | `var oResourceModel = new sap.ui.model.resource.ResourceModel(/* oData: object */);` |
| sap.ui.model.SelectionModel | public | iSelectionMode:int | `var oSelectionModel = new sap.ui.model.SelectionModel(/* iSelectionMode: int */);` |
| sap.ui.model.Sorter | public | vSorterInfo:string\|object, ?bDescending:boolean, ?vGroup:boolean\|function, ?fnComparator:function | `var oSorter = new sap.ui.model.Sorter(/* vSorterInfo: string\|object */);` |
| sap.ui.model.StaticBinding | public | vValue:any | `var oStaticBinding = new sap.ui.model.StaticBinding(/* vValue: any */);` |
| sap.ui.model.TreeBinding | public | oModel:sap.ui.model.Model, sPath:string, ?oContext:sap.ui.model.Context, ?aFilters:sap.ui.model.Filter[]\|sap.ui.model.Filter, ?mParameters:object, ?aSorters:sap.ui.model.Sorter[]\|sap.ui.model.Sorter | `var oTreeBinding = new sap.ui.model.TreeBinding(/* oModel: sap.ui.model.Model */, /* sPath: string */);` |
| sap.ui.model.ValidateException | public | message:string, ?violatedConstraints:string[] | `var oValidateException = new sap.ui.model.ValidateException(/* message: string */);` |
| sap.ui.model.xml.XMLModel | public | oData:XMLDocument\|string | `var oXMLModel = new sap.ui.model.xml.XMLModel(/* oData: XMLDocument\|string */);` |
| sap.ui.model.xml.XMLTreeBinding | protected | ?oModel:sap.ui.model.xml.XMLModel, Path:string, ?oContext:object, ?aFilters:sap.ui.model.Filter[]\|sap.ui.model.Filter, ?mParameters:object, ?aSorters:sap.ui.model.Sorter[]\|sap.ui.model.Sorter | `var oXMLTreeBinding = new sap.ui.model.xml.XMLTreeBinding(/* oModel?: sap.ui.model.xml.XMLModel */, /* Path: string */);` |
| sap.ui.test.matchers.Ancestor | public | vAncestor:object\|string, ?bDirect:boolean | `var oAncestor = new sap.ui.test.matchers.Ancestor(/* vAncestor: object\|string */);` |
| sap.ui.test.matchers.Descendant | public | vDescendantControl:object\|string, ?bDirect:boolean | `var oDescendant = new sap.ui.test.matchers.Descendant(/* vDescendantControl: object\|string */);` |
| sap.ui.test.matchers.Properties | public | oProperties:object | `var oProperties = new sap.ui.test.matchers.Properties(/* oProperties: object */);` |
| sap.ui.test.matchers.Sibling | public | vSibling:object\|string, ?oOptions:object | `var oSibling = new sap.ui.test.matchers.Sibling(/* vSibling: object\|string */);` |
| sap.ui.documentation.sdk.controller.ErrorHandler | public | oComponent:sap.ui.core.UIComponent | `var oErrorHandler = new sap.ui.documentation.sdk.controller.ErrorHandler(/* oComponent: sap.ui.core.UIComponent */);` |
| sap.ui.export.util.Filter | public | sProperty:string, vRawFilter:object\|object[], ?sLabel:string | `var oFilter = new sap.ui.export.util.Filter(/* sProperty: string */, /* vRawFilter: object\|object[] */);` |
| sap.ui.fl.apply._internal.controlVariants.URLHandler | restricted | mPropertyBag:object | `var oURLHandler = new sap.ui.fl.apply._internal.controlVariants.URLHandler(/* mPropertyBag: object */);` |
| sap.ui.fl.apply._internal.flexObjects.CompVariant | restricted | mPropertyBag:object | `var oCompVariant = new sap.ui.fl.apply._internal.flexObjects.CompVariant(/* mPropertyBag: object */);` |
| sap.ui.fl.apply._internal.flexObjects.ControllerExtensionChange | restricted | mPropertyBag:object | `var oControllerExtensionChange = new sap.ui.fl.apply._internal.flexObjects.ControllerExtensionChange(/* mPropertyBag: object */);` |
| sap.ui.fl.apply._internal.flexObjects.FlVariant | restricted | mPropertyBag:object | `var oFlVariant = new sap.ui.fl.apply._internal.flexObjects.FlVariant(/* mPropertyBag: object */);` |
| sap.ui.fl.descriptorRelated.api.DescriptorChange | restricted | mChangeFile:object, oInlineChange:sap.ui.fl.descriptorRelated.api.DescriptorInlineChange, oAppComponent:object | `var oDescriptorChange = new sap.ui.fl.descriptorRelated.api.DescriptorChange(/* mChangeFile: object */, /* oInlineChange: sap.ui.fl.descriptorRelated.api.DescriptorInlineChange */, /* oAppComponent: object */);` |
| sap.ui.fl.Utils.FakePromise | restricted, deprecated | vInitialValue:any, vError:any, sInitialPromiseIdentifier:string | `var oFakePromise = new sap.ui.fl.Utils.FakePromise(/* vInitialValue: any */, /* vError: any */, /* sInitialPromiseIdentifier: string */);` |
| sap.ui.fl.variants.VariantModel | restricted | oData:object, mPropertyBag:object | `var oVariantModel = new sap.ui.fl.variants.VariantModel(/* oData: object */, /* mPropertyBag: object */);` |
| sap.ui.fl.write._internal.appVariant.AppVariant | restricted | mPropertyBag:object | `var oAppVariant = new sap.ui.fl.write._internal.appVariant.AppVariant(/* mPropertyBag: object */);` |
| sap.ui.fl.write._internal.appVariant.AppVariantInlineChange | restricted | mPropertyBag:object | `var oAppVariantInlineChange = new sap.ui.fl.write._internal.appVariant.AppVariantInlineChange(/* mPropertyBag: object */);` |
| sap.ui.generic.app.ApplicationController | public | oModel:sap.ui.model.odata.v2.ODataModel, oView:sap.ui.core.mvc.View | `var oApplicationController = new sap.ui.generic.app.ApplicationController(/* oModel: sap.ui.model.odata.v2.ODataModel */, /* oView: sap.ui.core.mvc.View */);` |
| sap.ui.generic.app.navigation.service.NavError | public, deprecated | sErrorCode:string | `var oNavError = new sap.ui.generic.app.navigation.service.NavError(/* sErrorCode: string */);` |
| sap.ui.generic.app.navigation.service.NavigationHandler | public, deprecated | oController:object, ?sParamHandlingMode:string | `var oNavigationHandler = new sap.ui.generic.app.navigation.service.NavigationHandler(/* oController: object */);` |
| sap.ui.generic.app.transaction.BaseController | public | oModel:sap.ui.model.odata.v2.ODataModel, oQueue:sap.ui.generic.app.util.Queue, oDraftMergeTimer:Object | `var oBaseController = new sap.ui.generic.app.transaction.BaseController(/* oModel: sap.ui.model.odata.v2.ODataModel */, /* oQueue: sap.ui.generic.app.util.Queue */, /* oDraftMergeTimer: Object */);` |
| sap.ui.generic.app.transaction.DraftContext | public | oModel:sap.ui.model.odata.v2.ODataModel | `var oDraftContext = new sap.ui.generic.app.transaction.DraftContext(/* oModel: sap.ui.model.odata.v2.ODataModel */);` |
| sap.ui.generic.app.transaction.DraftController | public | oModel:sap.ui.model.odata.v2.ODataModel, oQueue:sap.ui.generic.app.util.Queue, oDraftMergeTimer:Object | `var oDraftController = new sap.ui.generic.app.transaction.DraftController(/* oModel: sap.ui.model.odata.v2.ODataModel */, /* oQueue: sap.ui.generic.app.util.Queue */, /* oDraftMergeTimer: Object */);` |
| sap.ui.generic.app.transaction.TransactionController | public | oModel:sap.ui.model.odata.v2.ODataModel, oQueue:sap.ui.generic.app.util.Queue, mParams:Object<string,any>, oDraftMergeTimer:Object | `var oTransactionController = new sap.ui.generic.app.transaction.TransactionController(/* oModel: sap.ui.model.odata.v2.ODataModel */, /* oQueue: sap.ui.generic.app.util.Queue */, /* mParams: Object<string,any> */, /* oDraftMergeTimer: Object */);` |
| sap.ui.joule.frontend.JouleConnector | public | sClientId:string, ?oOptions:object | `var oJouleConnector = new sap.ui.joule.frontend.JouleConnector(/* sClientId: string */);` |
| sap.ui.mdc.condition.ConditionModelPropertyBinding | restricted | oModel:sap.ui.mdc.condition.ConditionModel, sPath:string, oContext:sap.ui.model.Context, ?mParameters:object | `var oConditionModelPropertyBinding = new sap.ui.mdc.condition.ConditionModelPropertyBinding(/* oModel: sap.ui.mdc.condition.ConditionModel */, /* sPath: string */, /* oContext: sap.ui.model.Context */);` |
| sap.ui.mdc.condition.ConditionValidateException | restricted | message:string, ?violatedConstraints:string[], oCondition:sap.ui.mdc.condition.ConditionObject, aConditions:sap.ui.mdc.condition.ConditionObject[] | `var oConditionValidateException = new sap.ui.mdc.condition.ConditionValidateException(/* message: string */, /* violatedConstraints?: string[] */, /* oCondition: sap.ui.mdc.condition.ConditionObject */, /* aConditions: sap.ui.mdc.condition.ConditionObject[] */);` |
| sap.ui.mdc.condition.Operator | public | oConfiguration:object | `var oOperator = new sap.ui.mdc.condition.Operator(/* oConfiguration: object */);` |
| sap.ui.mdc.condition.RangeOperator | public | oConfiguration:object | `var oRangeOperator = new sap.ui.mdc.condition.RangeOperator(/* oConfiguration: object */);` |
| sap.ui.rta.util.ai.FrontendActionResult | restricted | isSuccess:boolean, ?payload:any, ?error:sap.ui.rta.util.ai.FrontendActionError | `var oFrontendActionResult = new sap.ui.rta.util.ai.FrontendActionResult(/* isSuccess: boolean */);` |
| sap.ui.vk.dvl.GraphicsCore | public, deprecated | runtimeSettings:object, webGLContextAttributes:object | `var oGraphicsCore = new sap.ui.vk.dvl.GraphicsCore(/* runtimeSettings: object */, /* webGLContextAttributes: object */);` |
| sap.ui.vk.threejs.Scene | public | scene:THREE.Scene | `var oScene = new sap.ui.vk.threejs.Scene(/* scene: THREE.Scene */);` |
| sap.ui.vtm.Lookup | public, deprecated | equalsFunc:function | `var oLookup = new sap.ui.vtm.Lookup(/* equalsFunc: function */);` |
| sap.ui.vtm.ProgressDialog | public, deprecated | scene:sap.ui.vtm.Scene | `var oProgressDialog = new sap.ui.vtm.ProgressDialog(/* scene: sap.ui.vtm.Scene */);` |
| sap.ushell.modules.Assistant.AssistantProvider | restricted | oAssistantAPI:sap.ushell.modules.Assistant.AssistantAPI | `var oAssistantProvider = new sap.ushell.modules.Assistant.AssistantProvider(/* oAssistantAPI: sap.ushell.modules.Assistant.AssistantAPI */);` |
| sap.ushell.modules.NavigationMenu.ListProvider | restricted | oListProviderAPI:sap.ushell.modules.NavigationMenu.ListProviderAPI | `var oListProvider = new sap.ushell.modules.NavigationMenu.ListProvider(/* oListProviderAPI: sap.ushell.modules.NavigationMenu.ListProviderAPI */);` |
| sap.ushell.modules.Notifications.NotificationsProvider | restricted | oNotificationsAPI:sap.ushell.modules.Notifications.NotificationsAPI | `var oNotificationsProvider = new sap.ushell.modules.Notifications.NotificationsProvider(/* oNotificationsAPI: sap.ushell.modules.Notifications.NotificationsAPI */);` |
| sap.ushell.modules.Search.SearchProvider | restricted | oSearchAPI:sap.ushell.modules.Search.SearchAPI | `var oSearchProvider = new sap.ushell.modules.Search.SearchProvider(/* oSearchAPI: sap.ushell.modules.Search.SearchAPI */);` |
| sap.ushell.services.Personalization.VariantSetAdapter | public, deprecated | oContextContainer:object | `var oVariantSetAdapter = new sap.ushell.services.Personalization.VariantSetAdapter(/* oContextContainer: object */);` |
| sap.ushell.services.PersonalizationV2.VariantSetAdapter | public | oContextContainer:sap.ushell.services.PersonalizationV2.ContextContainer | `var oVariantSetAdapter = new sap.ushell.services.PersonalizationV2.VariantSetAdapter(/* oContextContainer: sap.ushell.services.PersonalizationV2.ContextContainer */);` |
| sap.ushell.System | public | oData:object | `var oSystem = new sap.ushell.System(/* oData: object */);` |
| sap.ushell.utils.LogError | restricted | sMessage:string, ?sComponent:string | `var oLogError = new sap.ushell.utils.LogError(/* sMessage: string */);` |
| sap.zen.dsh.widgets.SDKModel | public, deprecated | oData:object | `var oSDKModel = new sap.zen.dsh.widgets.SDKModel(/* oData: object */);` |
