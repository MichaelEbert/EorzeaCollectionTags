
//filter specific element: hard because we dont know what piece. 

function GearItem(gearset, slot, node = null)
{
	this.node = node;
	this.set = gearset;
	this.slot = slot;
}

function GearItemTags(gearset, slot, tagList)
{
	this.set = gearset;
	this.slot = slot;
	this.tags = tagList.split(",");
}

let url = new URL(document.URL);
let maybeSlot = url.searchParams.get("piece");
// tags to search are "everything" by default. dont set history entry cause dont need to write to actual url until something changes.
url.searchParams.set("tags", url.searchParams.get("tags") ?? 0b1111111111111111);
document.tags = {};

function getSlot(collectionNode)
{
	//TODO parse per-item if page is not filtered by slot
	return maybeSlot;
}

// ========Filtering=========

function tryParseItem(collectionNode)
{
	try{
		//if we fail just skip filtering it
		const gearsetLink = collectionNode.querySelector("a.collection-image").href;
		let parts = gearsetLink.split('/');
		return new GearItem(parts[parts.length-1], getSlot(collectionNode), collectionNode);
	}
	catch (e)
	{
		return null;
	}
}

async function assignItemTags(items)
{
	//todo check against server
	// send list of {set, slot}. get back {set,slot,tags?}
	//need to remap {set,slot} to nodes.
	let response = await getTagsForItems(items);
	for(let taggedItem of response){
		let maybeLocalItem = items.find(x=>x.slot == taggedItem.slot && x.set == taggedItem.set);
		if(maybeLocalItem != null)
		{
			maybeLocalItem.tags = taggedItem.tags;
		}
	}
}

function createTagFilter()
{
	//default filter is all on
	const filters = url.searchParams.get("tags");
	const sidebar = document.getElementsByTagName("aside")[0];
	//try to clone the "content type" node
	let tagFilter = document.createElement("details");
	tagFilter.className = "field card";
	let tagName = document.createElement("summary");
	tagName.innerText = "Tags";
	tagName.className = "has-text-text";
	tagFilter.appendChild(tagName);
	
	document.tags.byCategory.forEach(cat=>
	{
		let subdiv = document.createElement("div");
		subdiv.style.margin = "0.5em"
		for(const tag of cat)
		{
			let opt = document.createElement("label");
			opt.style.display="block";
			let chck = document.createElement("input");
			chck.classList.add("x-itemTagCheck");
			chck.type="checkbox";
			chck.autocomplete="on";
			chck.value=tag.name;
			chck.checked = (tag.id & filters) != 0;
			chck.onchange = filterToSelected;
			
			opt.appendChild(chck);
			let lbl = document.createElement("span");
			lbl.innerText = tag.name;
			lbl.title = tag.desc;
			opt.append(lbl);
			
			subdiv.appendChild(opt);
		}
		tagFilter.appendChild(subdiv);
	});
	
	sidebar.querySelector("div.mt-4").before(tagFilter);
}

let pageItems = null;
//placeholder so you can replace items
const jail = document.createDocumentFragment();
let nextid = 1;

function makePlaceholder(id)
{
	let p = document.createElement("span");
	p.id = id;
	return p;
}

function filterToSelected(ev)
{
	//becaues this is client side, dont reload page just edit current url
	let filter = url.searchParams.get("tags");
	if(ev != undefined)
	{
		tagObject = document.tags.asList.find(x=>x.name == ev.target.value);
		if(!ev.target.checked)
		{
			filter &= ~tagObject.id
		}
		else{
			filter |= tagObject.id
		}
	}
	
	//OR together filters in same category.
	// need successive filters. unfortunately.
	let passItems = pageItems;
	let failItems = [];
	document.tags.byCategory.forEach(cat=>{
		let allowedTags = cat.filter(t=>(t.id & filter)).map(t=>t.name);
		let newPassItems = [];
		// only filter if at least 1 category is unselected
		if(allowedTags.length != cat.length)
		{
			//keep item if it matches any tag in allowedTags.
			for(let item of passItems)
			{
				if(item.tags?.some(t=>allowedTags.includes(t)))
				{
					newPassItems.push(item);
				}
				else{
					failItems.push(item);
				}
			}
			// if we filtered, update next starting items to the passed list.
			passItems = newPassItems;
		}
	});
	
	//finally, add all succeeded items and remove all failed items
	for(let item of passItems)
	{		
		let removalNode = item.node.parentElement;
		let placeholderId = removalNode.id+"-placeholder";
		let placeholder = document.getElementById(placeholderId);
		if(placeholder != null){
			placeholder.after(removalNode);
			jail.appendChild(placeholder);
		}
	}
	// to delete, delete the parent.
	for(let item of failItems)
	{		
		let removalNode = item.node.parentElement;
		if(removalNode.id == null || removalNode.id == "")
		{
			removalNode.id = "AUTO-"+nextid;
			nextid++;
		}
		let placeholderId = removalNode.id+"-placeholder";
		let placeholder = jail.getElementById(placeholderId) ?? makePlaceholder(placeholderId);
		removalNode.after(placeholder);
		jail.appendChild(removalNode);
	}
	//update url if search successful
	updateFilterUrl(filter);
}

async function setupFilteringForPage()
{
	const pageNodes = document.getElementsByClassName("collection");
	pageItems = Array.from(pageNodes).map(x=>{
		let rval = tryParseItem(x);
		if(apiKey != null && apiKey != ""){
			createTagAssigner(x, rval);
		}
		return rval;
	});
	await assignItemTags(pageItems);
	createTagFilter();
}

function updateFilterUrl(newFilter)
{
	//update all links on page.
	url.searchParams.set("tags", newFilter);
	window.history.replaceState(null, null, url);
	
	document.querySelectorAll("a.pagination-link").forEach(a=>{
		let u = new URL(a.href);
		u.searchParams.set("tags", newFilter);
		a.href = u;
	});
}

// ==========Networking=============
const tagUrlList = "https://primalfc.org/eorzea/tags";
const itemUrlList = "https://primalfc.org/eorzea/bulk";
const tagUpdateUrl = "https://primalfc.org/eorzea/gearset/";

async function getTagsForItems(items)
{
	let resp = await fetch(itemUrlList, {
		method:"POST",
		headers: {"content-type":"application/json"},
		body: JSON.stringify(items)
	});
	const asJson = await resp.json();
	return asJson;
}

async function loadTagList()
{
	let resp = await fetch(tagUrlList);
	let asJson = await resp.json();
	for(let tag of asJson)
	{
		//replace linear id with flags
		tag.id = 1<<(tag.id - 1);
	}
	document.tags.asList = asJson;
	
	let categories = [];
	asJson.forEach(x=>categories[x.category] = (categories[x.category] ?? []).concat([x]));
	document.tags.byCategory = categories;
}

async function sendTagUpdate()
{
	if(popoverState.busy)
	{
		throw "already sending data";
	}
	popoverState.busy = true;
	
	let body = {
		magic: apiKey??"",
		add:[],
		remove:[]
	};
	
	for(var check of popoverState.checks)
	{
		if(check.checked && !popoverState.startingTags.includes(check.value))
		{
			body.add.push(check.value);
		}
		if(!check.checked && popoverState.startingTags.includes(check.value))
		{
			body.remove.push(check.value);
		}
	}
	
	let resp = await fetch(tagUpdateUrl+popoverState.currentItem.set+"/"+popoverState.currentItem.slot, 
	{
		method:"PATCH",
		headers: {"content-type":"application/json"},
		body: JSON.stringify(body)
	});
	//update local if submission worked
	if(resp.ok){
		popoverState.currentItem.tags = popoverState.currentItem.tags.filter(x=>!body.remove.includes(x)).concat(body.add);
	}
	popoverState.element.hidePopover();
	popoverState.busy = false;
}

function sendTagAsync()
{
	if(popoverState.busy)
	{
		throw "already sending data";
	}
	sendTagUpdate();
}

//=========popover/assigning tags===========

let popoverState = {
	element: null,
	currentItem: null,
	checks: [],
	startingTags:[],
	busy: false
}

function createPopover()
{
	let popover = document.createElement("div");
	popover.id="tagPopover";
	popover.popover = "auto";
	let itemTitle = document.createElement("span");
	itemTitle.id = "popover-itemtitle";
	popover.innerText = "Tags";
	popover.appendChild(itemTitle);

	document.tags.byCategory.forEach(cat=>
	{
		let subdiv = document.createElement("div");
		subdiv.style.margin = "0.5em"
		for(const tag of cat)
		{
			let opt = document.createElement("label");
			opt.style.display="block";
			let chck = document.createElement("input");
			chck.classList.add("x-itemTagCheck");
			chck.type="checkbox";
			chck.autocomplete="on";
			chck.value=tag.name;
			chck.id="popover-"+tag.name;
			popoverState.checks.push(chck);
			
			opt.appendChild(chck);
			let lbl = document.createElement("span");
			lbl.innerText = tag.name;
			lbl.title = tag.desc;
			opt.append(lbl);
			
			subdiv.appendChild(opt);
		}
		popover.appendChild(subdiv);
	});

	let submitBtn = document.createElement("button");
	submitBtn.innerText = "submit";
	submitBtn.onclick = sendTagAsync;
	popover.appendChild(submitBtn);

	document.getElementsByTagName("form")[0].before(popover);
	popoverState.element = popover;
}

function setPopoverCheckboxes(item)
{
	let popover = document.getElementById("tagPopover");
	popoverState.currentItem = item;
	document.getElementById("popover-itemtitle").innerText = "("+item.set+"-"+item.slot+")";
	popoverState.startingTags = [];
	for(const check of popoverState.checks)
	{
		check.checked = false;
	}
	for(const tag of item.tags)
	{
		let maybePopCheck = document.getElementById("popover-"+tag);
		if(maybePopCheck != null){
			maybePopCheck.checked = true;
			popoverState.startingTags.push(tag);
		}
	}
}

function createTagAssigner(collectionNode, parsedItem)
{
	const insertAfter = collectionNode.querySelector(".b-tooltip.is-primary");
	const popover = document.getElementById("tagPopover");
	let tagPop2 = document.createElement("div");
	let tagPopBtn = document.createElement("button");
	tagPopBtn.popovertarget="tagPopover";
	tagPopBtn.innerText="tag";
	tagPopBtn.className="tag is-background-dark";
	tagPopBtn.onclick = ()=>{
		setPopoverCheckboxes(parsedItem);
		popover.showPopover();
		return false;//so we don't reload the page
	};
	tagPop2.appendChild(tagPopBtn);
	insertAfter.after(tagPop2);
}

// ======general setup=========

let apiKey = "";


if(url.pathname == "/gearsets" && url.searchParams.get("piece") != null)
{
	loadTagList().then(async ()=>{
		res = await browser.storage.sync.get('apiKey');
		apiKey = res.apiKey;
		window.apiKey = ()=>{return apiKey};
		createPopover();
		await setupFilteringForPage();
		filterToSelected();
	});
}