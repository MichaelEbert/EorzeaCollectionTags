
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

let maybeSlot = (new URL(document.URL)).searchParams.get("piece");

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
	const sidebar = document.getElementsByTagName("aside")[0];
	//try to clone the "content type" node
	let tagFilter = document.createElement("details");
	tagFilter.className = "field card";
	let tagName = document.createElement("summary");
	tagName.innerText = "Tags";
	tagName.className = "has-text-text";
	tagFilter.appendChild(tagName);
	
	for(const tag of document.tagList)
	{
		let opt = document.createElement("label");
		opt.style.display="block";
		let chck = document.createElement("input");
		chck.classList.add("x-itemTagCheck");
		chck.type="checkbox";
		chck.autocomplete="on";
		chck.value=tag.name;
		chck.checked = true;
		chck.onchange = filterToSelected;
		
		opt.appendChild(chck);
		let lbl = document.createElement("span");
		lbl.innerText = tag.name;
		lbl.title = tag.desc;
		opt.append(lbl);
		
		tagFilter.appendChild(opt);
	}
	
	sidebar.querySelector("div.mt-4").before(tagFilter);
}

let pageItems = null;
document.tagList = null;
//placeholder so you can replace items
const jail = document.createDocumentFragment();
let nextid = 1;

function makePlaceholder(id)
{
	let p = document.createElement("span");
	p.id = id;
	return p;
}

function removeByTag(tag)
{
	for(let item of pageItems)
	{
		// to delete, delete the parent.
		
		if(item.tags?.includes(tag))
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
	}
}

function addByTag(tag)
{
	for(let item of pageItems)
	{
		if(item.tags?.includes(tag))
		{
			let removalNode = item.node.parentElement;
			if(removalNode.id == null || removalNode.id == "")
			{
				removalNode.id = "AUTO-"+nextid;
				nextid++;
			}
			let placeholderId = removalNode.id+"-placeholder";
			let placeholder = document.getElementById(placeholderId);
			if(placeholder != null){
				placeholder.after(removalNode);
				jail.appendChild(placeholder);
			}
		}
	}
}

function filterToSelected(el)
{
	if(!el.target.checked)
	{
		removeByTag(el.target.value);
	}
	else{
		addByTag(el.target.value);
	}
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
	const asJson = await resp.json();
	document.tagList = asJson;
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

	for(const tag of document.tagList)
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
		
		popover.appendChild(opt);
	}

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

let u = new URL(document.URL);
if(u.pathname == "/gearsets" && u.searchParams.get("piece") != null)
{
	loadTagList().then(async ()=>{
		res = await browser.storage.sync.get('apiKey');
		apiKey = res.apiKey;
		window.apiKey = ()=>{return apiKey};
		createPopover();
		await setupFilteringForPage();
	});
}